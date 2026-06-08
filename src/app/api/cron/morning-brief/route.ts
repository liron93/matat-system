import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail, renderEmailLayout } from '@/lib/email'

/**
 * GET /api/cron/morning-brief
 *
 * Daily cron at 07:00 UTC (09:00 Israel time).
 * Claude reads all active projects and sends a personalized Hebrew
 * briefing to the super admin (morning_brief_email in app_settings).
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any

  // Get recipient email
  const { data: emailRow } = await admin
    .from('app_settings')
    .select('value')
    .eq('key', 'morning_brief_email')
    .maybeSingle()
  const recipientEmail = (emailRow?.value as string | undefined)?.trim()
  if (!recipientEmail) {
    return NextResponse.json({ success: false, reason: 'morning_brief_email not configured' })
  }

  // Fetch all active projects with task counts
  const { data: projects } = await admin
    .from('projects')
    .select(`
      id, name, client_name, current_stage, progress_percent,
      pm_name, estimated_end, start_date, status,
      client_tasks ( id, is_completed, due_date, is_urgent )
    `)
    .eq('status', 'active')
    .order('current_stage', { ascending: true })

  const rows = (projects ?? []) as ProjectRow[]

  if (rows.length === 0) {
    return NextResponse.json({ success: true, reason: 'no active projects' })
  }

  const todayStr = new Date().toISOString().slice(0, 10)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Build data summary for Claude
  const projectSummaries = rows.map((p) => {
    const tasks = (p.client_tasks ?? []) as TaskSummary[]
    const pending = tasks.filter((t) => !t.is_completed)
    const overdue = pending.filter((t) => t.due_date && new Date(t.due_date) < today)
    const urgent = pending.filter((t) => t.is_urgent)

    return {
      name: p.name,
      client: p.client_name,
      stage: p.current_stage,
      progress: p.progress_percent,
      pm: p.pm_name ?? 'לא מוגדר',
      estimated_end: p.estimated_end ?? null,
      pending_tasks: pending.length,
      overdue_tasks: overdue.length,
      urgent_tasks: urgent.length,
    }
  })

  // Ask Claude to write the brief
  const briefText = await claudeWriteBrief(projectSummaries, todayStr)

  // Format as HTML email
  const formattedHtml = briefText
    .split('\n')
    .map((line) => {
      if (line.startsWith('##')) return `<h2 style="font-size:16px;color:#1d4ed8;margin:20px 0 8px;">${line.replace(/^##\s*/, '')}</h2>`
      if (line.startsWith('#')) return `<h1 style="font-size:20px;color:#111827;margin:0 0 16px;">${line.replace(/^#\s*/, '')}</h1>`
      if (line.startsWith('- ') || line.startsWith('• ')) return `<li style="font-size:14px;color:#374151;line-height:1.8;">${line.replace(/^[-•]\s*/, '')}</li>`
      if (line.startsWith('**') && line.endsWith('**')) return `<p style="font-size:14px;font-weight:700;color:#111827;margin:8px 0;">${line.replace(/\*\*/g, '')}</p>`
      if (line.trim() === '') return '<br/>'
      return `<p style="font-size:14px;color:#374151;line-height:1.8;margin:4px 0;">${line}</p>`
    })
    .join('\n')

  const html = renderEmailLayout(`
    <div dir="rtl" style="text-align:right;">
      ${formattedHtml}
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;"/>
      <p style="font-size:12px;color:#9ca3af;margin:0;">
        דיווח אוטומטי ממערכת MATAT • ${todayStr}
      </p>
    </div>
  `)

  const dateFormatted = new Date().toLocaleDateString('he-IL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  const { error } = await sendEmail({
    to: recipientEmail,
    subject: `☀️ דיווח בוקרי — ${dateFormatted}`,
    html,
  })

  return NextResponse.json({
    success: !error,
    date: todayStr,
    projects: rows.length,
    ...(error ? { error } : {}),
  })
}

// ─── Claude brief writer ──────────────────────────────────────────────────────

type ProjectSummary = {
  name: string; client: string; stage: number; progress: number
  pm: string; estimated_end: string | null
  pending_tasks: number; overdue_tasks: number; urgent_tasks: number
}

async function claudeWriteBrief(
  projects: ProjectSummary[],
  date: string,
): Promise<string> {
  const apiKey = await getAnthropicApiKey()
  const projectLines = projects.map(buildProjectLine).join('\n')

  const prompt = `אתה העוזר האישי של מנהל סוכנות Shopify בשם MATAT.
כל בוקר אתה מכין עבורו דיווח קצר וחד על כל הפרויקטים הפעילים.

היום: ${date}

נתוני הפרויקטים:
${projectLines}

הנחיות לדיווח:
1. התחל בכותרת: "# ☀️ דיווח בוקרי — ${date}"
2. כתוב executive summary קצר (2-3 משפטים): כמה פרויקטים פעילים, מה בולט היום
3. לכל פרויקט שורה אחת בפורמט: "**[שם]** — שלב [X] | [%]% | PM: [שם] | [מ' ממתינות] משימות"
   - אם יש משימות באיחור — הוסף בסוף: "⚠️ [X] באיחור"
   - אם יש משימות דחופות — הוסף: "🔴 דחוף"
4. בסוף: "## פעולות נדרשות היום" — רשימה קצרה של מה לטפל בו ראשון (מקסימום 5 סעיפים)
5. כתוב בעברית, קצר, ענייני. מקסימום 300 מילים.

החזר את הדיווח בלבד, בלי הסברים נוספים.`

  if (!apiKey) return buildFallbackBrief(projects, date)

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
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }],
      }),
      cache: 'no-store',
    })

    if (!response.ok) throw new Error(`Claude ${response.status}`)
    const data = (await response.json()) as { content: Array<{ type: string; text: string }> }
    return data.content?.[0]?.text?.trim() ?? buildFallbackBrief(projects, date)
  } catch {
    return buildFallbackBrief(projects, date)
  }
}

function buildProjectLine(p: ProjectSummary) {
  const flags = [
    p.overdue_tasks > 0 ? `⚠️ ${p.overdue_tasks} באיחור` : '',
    p.urgent_tasks > 0 ? '🔴 דחוף' : '',
  ].filter(Boolean).join(' ')

  return `פרויקט: ${p.name} | לקוח: ${p.client} | שלב ${p.stage} | ${p.progress}% | PM: ${p.pm} | ${p.pending_tasks} משימות ממתינות${flags ? ` | ${flags}` : ''}`
}

function buildFallbackBrief(projects: ProjectSummary[], date: string): string {
  const lines = [`# ☀️ דיווח בוקרי — ${date}`, '', `${projects.length} פרויקטים פעילים.`, '']
  for (const p of projects) lines.push(`- ${buildProjectLine(p)}`)
  return lines.join('\n')
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

type TaskSummary = { id: string; is_completed: boolean; due_date: string | null; is_urgent: boolean }

type ProjectRow = {
  id: string; name: string; client_name: string; current_stage: number
  progress_percent: number; pm_name: string | null; estimated_end: string | null
  start_date: string | null; status: string
  client_tasks: TaskSummary[] | null
}
