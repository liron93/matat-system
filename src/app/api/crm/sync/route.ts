import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getGlobalChecklistTemplate } from '@/lib/checklist-global'
import { normalizeChecklistItems } from '@/lib/checklist-utils'
import { sendEmail, renderEmailLayout, getAppUrl } from '@/lib/email'
import { createClickUpSpaceForProject } from '@/lib/clickup-api'

const CRM_API_SECRET = process.env.CRM_API_SECRET

/**
 * POST /api/crm/sync
 *
 * Called by the CEO's CRM when a new client is created or updated.
 * Creates (or updates) the client and project, then fires the full
 * onboarding pipeline: welcome email, ClickUp Space, Teams alert,
 * and schedules the day-1/3/7 onboarding email sequence.
 *
 * Auth: Authorization: Bearer <CRM_API_SECRET>
 */
export async function POST(request: Request) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  if (!CRM_API_SECRET) {
    return NextResponse.json({ error: 'CRM integration not configured' }, { status: 500 })
  }

  const authHeader = request.headers.get('authorization') ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (token !== CRM_API_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // ── Parse body ────────────────────────────────────────────────────────────
  let body: {
    client: {
      name: string
      email: string
      company_name?: string
      phone?: string
      crm_id?: string
      temp_password?: string
    }
    project: {
      name: string
      pm_name?: string
      designer_name?: string
      developer_name?: string
      start_date?: string
      estimated_end?: string
    }
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { client, project } = body

  if (!client?.email || !client?.name || !project?.name) {
    return NextResponse.json(
      { error: 'Required fields: client.email, client.name, project.name' },
      { status: 422 }
    )
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any

  // ── Check if client already exists ────────────────────────────────────────
  const { data: existingClient } = await admin
    .from('clients')
    .select('id, auth_user_id')
    .eq('email', client.email.trim().toLowerCase())
    .maybeSingle()

  let clientId: string
  let portalPassword: string | null = null
  const isNewClient = !existingClient

  if (existingClient) {
    clientId = existingClient.id
    await admin
      .from('clients')
      .update({
        name: client.name.trim(),
        company_name: client.company_name?.trim() || null,
        phone: client.phone?.trim() || null,
      })
      .eq('id', clientId)
  } else {
    portalPassword = client.temp_password ?? generatePassword()

    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: client.email.trim().toLowerCase(),
      password: portalPassword,
      email_confirm: true,
      user_metadata: { name: client.name.trim() },
    })

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: `Failed to create auth user: ${authError?.message}` },
        { status: 500 }
      )
    }

    const { data: newClient, error: clientError } = await admin
      .from('clients')
      .insert({
        email: client.email.trim().toLowerCase(),
        name: client.name.trim(),
        company_name: client.company_name?.trim() || null,
        phone: client.phone?.trim() || null,
        auth_user_id: authData.user.id,
      })
      .select('id')
      .single()

    if (clientError || !newClient) {
      return NextResponse.json({ error: 'Failed to create client' }, { status: 500 })
    }

    clientId = newClient.id
  }

  // ── Create project ────────────────────────────────────────────────────────
  const globalChecklistTemplate = await getGlobalChecklistTemplate()
  const startDate = project.start_date || new Date().toISOString().slice(0, 10)
  const clientDisplayName = client.company_name?.trim() || client.name.trim()

  const { data: newProject, error: projectError } = await admin
    .from('projects')
    .insert({
      client_id: clientId,
      name: project.name.trim(),
      client_name: clientDisplayName,
      current_stage: 1,
      progress_percent: Math.round((1 / 8) * 100),
      status: 'active',
      start_date: startDate,
      estimated_end: project.estimated_end || null,
      pm_name: project.pm_name?.trim() || null,
      designer_name: project.designer_name?.trim() || null,
      developer_name: project.developer_name?.trim() || null,
    })
    .select('id')
    .single()

  if (projectError || !newProject) {
    return NextResponse.json({ error: 'Failed to create project' }, { status: 500 })
  }

  const projectId: string = newProject.id

  // Attach default checklist
  await admin.from('launch_checklists').insert({
    project_id: projectId,
    items: normalizeChecklistItems(globalChecklistTemplate),
  })

  // Log opening update
  await admin.from('updates').insert({
    project_id: projectId,
    type: 'status',
    message: `הפרויקט נפתח דרך ה-CRM — שלב קליטת פרויקט`,
  })

  const appUrl = await getAppUrl()

  // ── Run pipeline in parallel (non-blocking — failures don't abort the response) ──
  await Promise.allSettled([
    // 1. Create ClickUp Space and save its ID
    createClickUpSpaceForProject(project.name.trim(), clientDisplayName).then(async (spaceId) => {
      if (spaceId) {
        await admin
          .from('projects')
          .update({ clickup_space_id: spaceId })
          .eq('id', projectId)
      }
    }),

    // 2. Send welcome email (only for new clients who have a password)
    isNewClient && portalPassword
      ? sendWelcomeEmail({
          to: client.email.trim().toLowerCase(),
          clientName: client.name.trim(),
          projectName: project.name.trim(),
          portalUrl: `${appUrl}/dashboard`,
          portalPassword,
        })
      : Promise.resolve(),

    // 3. Schedule onboarding email sequence (days 1, 3, 7)
    scheduleOnboardingEmails(admin, projectId, clientId, startDate),
  ])

  return NextResponse.json({
    success: true,
    client_id: clientId,
    project_id: projectId,
    portal_url: `${appUrl}/dashboard`,
    ...(portalPassword ? { portal_password: portalPassword } : {}),
  })
}

// ─── Welcome email ────────────────────────────────────────────────────────────

async function sendWelcomeEmail({
  to,
  clientName,
  projectName,
  portalUrl,
  portalPassword,
}: {
  to: string
  clientName: string
  projectName: string
  portalUrl: string
  portalPassword: string
}) {
  const html = renderEmailLayout(`
    <div dir="rtl" style="text-align:right;">
      <h1 style="font-size:24px;color:#111827;margin:0 0 8px;">ברוכים הבאים לפורטל MATAT! 🎉</h1>
      <p style="font-size:15px;line-height:1.8;color:#374151;margin:0 0 24px;">
        שלום ${clientName},<br/>
        הפרויקט <strong>${projectName}</strong> נפתח בהצלחה והצוות שלנו כבר עובד עליו.
      </p>

      <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:20px;margin:0 0 24px;">
        <p style="font-size:14px;font-weight:700;color:#0369a1;margin:0 0 12px;">פרטי כניסה לפורטל</p>
        <p style="font-size:14px;color:#374151;margin:0 0 6px;">
          <strong>אימייל:</strong> ${to}
        </p>
        <p style="font-size:14px;color:#374151;margin:0 0 6px;">
          <strong>סיסמה זמנית:</strong>
          <span style="font-family:monospace;background:#e0f2fe;padding:2px 8px;border-radius:4px;">${portalPassword}</span>
        </p>
        <p style="font-size:12px;color:#6b7280;margin:12px 0 0;">מומלץ לשנות את הסיסמה לאחר הכניסה הראשונה.</p>
      </div>

      <div style="margin:0 0 24px;">
        <p style="font-size:14px;font-weight:700;color:#111827;margin:0 0 12px;">מה תוכלו לעשות בפורטל:</p>
        <ul style="margin:0;padding-right:20px;color:#374151;font-size:14px;line-height:2;">
          <li>לעקוב אחרי התקדמות הפרויקט בזמן אמת</li>
          <li>לצפות במשימות הממתינות לכם</li>
          <li>לקרוא עדכונים מהצוות</li>
        </ul>
      </div>

      <a href="${portalUrl}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;padding:14px 28px;font-size:15px;font-weight:700;">
        כניסה לפורטל →
      </a>
    </div>
  `)

  return sendEmail({
    to,
    subject: `ברוכים הבאים — הפרויקט ${projectName} נפתח!`,
    html,
  })
}

// ─── Onboarding sequence scheduler ───────────────────────────────────────────

async function scheduleOnboardingEmails(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: any,
  projectId: string,
  clientId: string,
  startDate: string,
) {
  const start = new Date(startDate)
  const days = [1, 3, 7] as const

  const rows = days.map((day) => {
    const scheduled = new Date(start)
    scheduled.setDate(scheduled.getDate() + day)
    return {
      project_id: projectId,
      client_id: clientId,
      day_number: day,
      scheduled_for: scheduled.toISOString().slice(0, 10),
    }
  })

  await admin.from('onboarding_emails').insert(rows)
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function generatePassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}
