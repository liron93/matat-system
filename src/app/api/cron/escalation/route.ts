import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail, renderEmailLayout, getAppUrl } from '@/lib/email'

/**
 * GET /api/cron/escalation
 *
 * Daily cron job (09:00 Israel time via vercel.json).
 * Scans all overdue, incomplete client tasks and escalates in 3 levels:
 *
 *   Level 1 (1-2 days): Claude-generated gentle reminder → client email
 *   Level 2 (3-4 days): Urgent reminder → client email + PM email
 *   Level 3 (5+ days):  PM email (strong alert) + dashboard update entry
 *
 * Each level fires only once per task (tracked via escalation_level column).
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayStr = today.toISOString().slice(0, 10)

  const { data: tasks } = await admin
    .from('client_tasks')
    .select(`
      id,
      title,
      due_date,
      escalation_level,
      project_id,
      projects (
        id,
        name,
        pm_name,
        client_id,
        clients ( email, name )
      )
    `)
    .eq('is_completed', false)
    .lt('due_date', todayStr)

  const rows = (tasks ?? []) as TaskRow[]
  const results = { checked: 0, escalated: 0, skipped: 0, errors: 0 }

  const appUrl = await getAppUrl()

  for (const task of rows) {
    const project = task.projects
    const client = project?.clients

    if (!project || !client?.email) {
      results.skipped += 1
      continue
    }

    const daysOverdue = Math.floor(
      (today.getTime() - new Date(task.due_date).getTime()) / 86_400_000
    )

    if (daysOverdue < 1) {
      results.skipped += 1
      continue
    }

    const targetLevel = daysOverdue >= 5 ? 3 : daysOverdue >= 3 ? 2 : 1
    results.checked += 1

    if (task.escalation_level >= targetLevel) {
      results.skipped += 1
      continue
    }

    const fromLevel = task.escalation_level + 1
    let hadError = false

    for (let level = fromLevel; level <= targetLevel; level++) {
      try {
        await runEscalationLevel(admin, level, {
          task,
          project,
          client: client as ClientInfo,
          daysOverdue,
          appUrl,
          portalTaskUrl: `${appUrl}/tasks`,
          portalAdminUrl: `${appUrl}/admin/projects/${project.id}`,
        })
      } catch (err) {
        console.error(`[escalation] level ${level} failed for task ${task.id}:`, err)
        hadError = true
        break
      }
    }

    if (!hadError) {
      await admin
        .from('client_tasks')
        .update({ escalation_level: targetLevel, last_escalated_at: new Date().toISOString() })
        .eq('id', task.id)
      results.escalated += 1
    } else {
      results.errors += 1
    }
  }

  return NextResponse.json({ success: true, date: todayStr, ...results })
}

// ─── Level dispatcher ─────────────────────────────────────────────────────────

async function runEscalationLevel(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: any,
  level: number,
  ctx: EscalationContext,
) {
  if (level === 1) {
    const body = await claudeGenerateReminder('gentle', ctx)
    await sendClientReminderEmail(ctx, body)
  }

  if (level === 2) {
    const body = await claudeGenerateReminder('urgent', ctx)
    await sendClientReminderEmail(ctx, body)
    await sendPmAlertEmail(2, ctx)
  }

  if (level === 3) {
    await sendPmAlertEmail(3, ctx)
    await admin.from('updates').insert({
      project_id: ctx.project.id,
      type: 'reminder',
      message: `⚠️ משימת הלקוח "${ctx.task.title}" באיחור של ${ctx.daysOverdue} ימים ולא הושלמה.`,
    })
  }
}

// ─── Claude personalized message ─────────────────────────────────────────────

async function claudeGenerateReminder(
  tone: 'gentle' | 'urgent',
  ctx: EscalationContext,
): Promise<string> {
  const apiKey = await getAnthropicApiKey()

  const promptMap = {
    gentle: `אתה כותב תזכורת קצרה ואדיבה ללקוח על משימה שממתינה לו בפרויקט.

פרטים:
- שם הלקוח: ${ctx.client.name}
- שם הפרויקט: ${ctx.project.name}
- המשימה: ${ctx.task.title}

כתוב 2-3 משפטים בעברית. היה אדיב, חם ומקצועי. אל תזכיר מספר ימים ספציפי. אל תתנצל.
המטרה: לעודד את הלקוח להשלים את המשימה כמה שיותר מהר.
החזר רק את הטקסט, ללא כותרת.`,

    urgent: `אתה כותב תזכורת ללקוח על משימה שחוסמת את התקדמות הפרויקט.

פרטים:
- שם הלקוח: ${ctx.client.name}
- שם הפרויקט: ${ctx.project.name}
- המשימה: ${ctx.task.title}

כתוב 2-3 משפטים בעברית. היה ישיר, ברור וענייני. הדגש שהפרויקט ממתין לפעולה הזאת.
אל תאיים. אל תזכיר מספר ימים ספציפי. החזר רק את הטקסט, ללא כותרת.`,
  }

  if (!apiKey) {
    return tone === 'gentle'
      ? `שלום ${ctx.client.name}, נשמח אם תוכלו להשלים את המשימה "${ctx.task.title}" בפרויקט ${ctx.project.name}.`
      : `שלום ${ctx.client.name}, המשימה "${ctx.task.title}" בפרויקט ${ctx.project.name} ממתינה לטיפולכם וחיונית להתקדמות.`
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 300,
        messages: [{ role: 'user', content: promptMap[tone] }],
      }),
      cache: 'no-store',
    })

    if (!response.ok) throw new Error(`Claude API ${response.status}`)

    const data = (await response.json()) as { content: Array<{ type: string; text: string }> }
    return data.content?.[0]?.text?.trim() ?? ''
  } catch {
    return tone === 'gentle'
      ? `שלום ${ctx.client.name}, נשמח אם תוכלו להשלים את המשימה "${ctx.task.title}".`
      : `שלום ${ctx.client.name}, המשימה "${ctx.task.title}" ממתינה לטיפולכם וחיונית להתקדמות הפרויקט.`
  }
}

// ─── Client reminder email ────────────────────────────────────────────────────

async function sendClientReminderEmail(ctx: EscalationContext, aiBody: string) {
  const html = renderEmailLayout(`
    <div dir="rtl" style="text-align:right;">
      <h1 style="font-size:20px;color:#111827;margin:0 0 16px;">תזכורת: ${ctx.task.title}</h1>
      <p style="font-size:15px;line-height:1.8;color:#374151;margin:0 0 20px;">${aiBody.replace(/\n/g, '<br/>')}</p>
      <a href="${ctx.portalTaskUrl}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;padding:12px 24px;font-size:15px;font-weight:700;">
        פתיחת רשימת המשימות
      </a>
    </div>
  `)

  await sendEmail({
    to: ctx.client.email,
    subject: `תזכורת: ${ctx.task.title} — ${ctx.project.name}`,
    html,
  })
}

// ─── PM alert email ───────────────────────────────────────────────────────────

async function sendPmAlertEmail(level: 2 | 3, ctx: EscalationContext) {
  const pmEmail = await getPmEmail(ctx.project.pm_name)
  if (!pmEmail) return

  const isUrgent = level === 3
  const html = renderEmailLayout(`
    <div dir="rtl" style="text-align:right;">
      <h1 style="font-size:20px;color:${isUrgent ? '#dc2626' : '#d97706'};margin:0 0 16px;">
        ${isUrgent ? '🚨 משימה קריטית באיחור' : '⚠️ משימת לקוח ממתינה לטיפול'}
      </h1>
      <table style="width:100%;border-collapse:collapse;margin:0 0 20px;">
        <tr><td style="padding:8px 0;color:#6b7280;font-size:14px;width:40%;">פרויקט</td><td style="font-size:14px;color:#111827;font-weight:600;">${ctx.project.name}</td></tr>
        <tr><td style="padding:8px 0;color:#6b7280;font-size:14px;">לקוח</td><td style="font-size:14px;color:#111827;">${ctx.client.name}</td></tr>
        <tr><td style="padding:8px 0;color:#6b7280;font-size:14px;">משימה</td><td style="font-size:14px;color:#111827;">${ctx.task.title}</td></tr>
        <tr><td style="padding:8px 0;color:#6b7280;font-size:14px;">ימים באיחור</td><td style="font-size:14px;color:${isUrgent ? '#dc2626' : '#d97706'};font-weight:700;">${ctx.daysOverdue} ימים</td></tr>
      </table>
      <p style="font-size:14px;color:#374151;margin:0 0 20px;">
        ${isUrgent
          ? 'המשימה חוסמת את הפרויקט ודורשת טיפול מיידי. מומלץ ליצור קשר ישיר עם הלקוח.'
          : 'הלקוח קיבל תזכורת אוטומטית. אם אין תגובה תוך 24 שעות — פנה ישירות.'}
      </p>
      <a href="${ctx.portalAdminUrl}" style="display:inline-block;background:#111827;color:#fff;text-decoration:none;border-radius:8px;padding:12px 24px;font-size:14px;font-weight:700;">
        פתיחת הפרויקט בפורטל
      </a>
    </div>
  `)

  await sendEmail({
    to: pmEmail,
    subject: `${isUrgent ? '🚨 דחוף' : '⚠️'}: ${ctx.task.title} — ${ctx.project.name} (${ctx.daysOverdue} ימים באיחור)`,
    html,
  })
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function getPmEmail(pmName: string | null): Promise<string | null> {
  if (!pmName) return null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data } = await db
    .from('admins')
    .select('email')
    .eq('worker_name', pmName)
    .maybeSingle()
  return (data?.email as string | undefined) ?? null
}

async function getAnthropicApiKey(): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data } = await db
    .from('app_settings')
    .select('value')
    .eq('key', 'anthropic_api_key')
    .maybeSingle()
  return (data?.value as string | undefined)?.trim() ?? process.env.ANTHROPIC_API_KEY ?? ''
}

// ─── Types ────────────────────────────────────────────────────────────────────

type ClientInfo = { email: string; name: string }

type ProjectInfo = {
  id: string
  name: string
  pm_name: string | null
  client_id: string
  clients: ClientInfo | null
}

type TaskRow = {
  id: string
  title: string
  due_date: string
  escalation_level: number
  project_id: string
  projects: ProjectInfo | null
}

type EscalationContext = {
  task: TaskRow
  project: ProjectInfo
  client: ClientInfo
  daysOverdue: number
  appUrl: string
  portalTaskUrl: string
  portalAdminUrl: string
}
