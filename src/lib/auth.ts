import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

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
