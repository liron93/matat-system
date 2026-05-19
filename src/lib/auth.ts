import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'
import { getAdminSession, getProjectFilter } from '@/lib/admin-session'

/** Returns the current session user, or null if unauthenticated. */
export async function getSessionUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user ?? null
}

/** Checks whether the current session user is in the admins table. */
export async function isAdmin(): Promise<boolean> {
  const user = await getSessionUser()
  if (!user) return false

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data } = await db
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  return !!data
}

/**
 * Use inside Server Actions. Returns an error object if the caller is not an admin.
 * Usage:
 *   const authError = await requireAdmin()
 *   if (authError) return authError
 */
export async function requireAdmin(): Promise<{ error: string } | null> {
  if (!(await isAdmin())) {
    return { error: 'Unauthorized' }
  }
  return null
}

/**
 * Use inside API Route handlers. Returns a 401 Response if the caller is not an admin.
 * Usage:
 *   const authErr = await requireAdminResponse()
 *   if (authErr) return authErr
 */
export async function requireAdminResponse(): Promise<NextResponse | null> {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return null
}

/**
 * Verifies that the current admin session has access to a specific project.
 * super_admin → always allowed.
 * pm → project.pm_name must match worker_name.
 * developer → project.developer_name must match worker_name.
 * team_lead → project.developer_name must be in team_member_names (or match self).
 *
 * Use inside Server Actions and page components.
 * Returns { error } if access is denied, null if allowed.
 */
export async function requireProjectAccess(projectId: string): Promise<{ error: string } | null> {
  const session = await getAdminSession()
  if (!session) return { error: 'Unauthorized' }

  const filter = getProjectFilter(session)
  if (filter.field === null) return null // super_admin — full access

  if (!filter.names || filter.names.length === 0) return { error: 'Unauthorized' }

  const db = createAdminClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (db as any)
    .from('projects')
    .select(filter.field)
    .eq('id', projectId)
    .maybeSingle() as { data: Record<string, string | null> | null }

  if (!data) return { error: 'Project not found' }

  const assignedValue = data[filter.field]
  if (!assignedValue || !filter.names.includes(assignedValue)) {
    return { error: 'Unauthorized' }
  }

  return null
}
