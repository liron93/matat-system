import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getGlobalChecklistTemplate } from '@/lib/checklist-global'
import { normalizeChecklistItems } from '@/lib/checklist-utils'

const CRM_API_SECRET = process.env.CRM_API_SECRET

/**
 * POST /api/crm/sync
 *
 * Called by the CEO's CRM when a new client is created or updated.
 * Creates (or updates) the client and project in this system.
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
      crm_id?: string         // ID in the CEO's CRM — stored for reference
      temp_password?: string  // if omitted, a random one is generated
    }
    project: {
      name: string
      pm_name?: string
      designer_name?: string
      developer_name?: string
      start_date?: string     // YYYY-MM-DD
      estimated_end?: string  // YYYY-MM-DD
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

  const admin = createAdminClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const adminW = admin as any

  // ── Check if client already exists ────────────────────────────────────────
  const { data: existingClient } = await admin
    .from('clients')
    .select('id, auth_user_id')
    .eq('email', client.email.trim().toLowerCase())
    .maybeSingle()

  let clientId: string
  let portalPassword: string | null = null

  if (existingClient) {
    // Update existing client details
    clientId = existingClient.id
    await adminW
      .from('clients')
      .update({
        name: client.name.trim(),
        company_name: client.company_name?.trim() || null,
        phone: client.phone?.trim() || null,
      })
      .eq('id', clientId)
  } else {
    // Create Supabase auth user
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

    // Insert into clients table
    const { data: newClient, error: clientError } = await adminW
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

  const { data: newProject, error: projectError } = await adminW
    .from('projects')
    .insert({
      client_id: clientId,
      name: project.name.trim(),
      client_name: client.company_name?.trim() || client.name.trim(),
      current_stage: 1,
      progress_percent: Math.round((1 / 8) * 100),
      status: 'active',
      start_date: project.start_date || new Date().toISOString().slice(0, 10),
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

  // Attach default checklist to new project
  await adminW.from('launch_checklists').insert({
    project_id: newProject.id,
    items: normalizeChecklistItems(globalChecklistTemplate),
  })

  // Log the opening update
  await adminW.from('updates').insert({
    project_id: newProject.id,
    type: 'status',
    message: `הפרויקט נפתח דרך ה-CRM — שלב קליטת פרויקט`,
  })

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://portal.matat.co.il'

  return NextResponse.json({
    success: true,
    client_id: clientId,
    project_id: newProject.id,
    portal_url: `${appUrl}/dashboard`,
    ...(portalPassword ? { portal_password: portalPassword } : {}),
  })
}

function generatePassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}
