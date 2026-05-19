'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/auth'
import { getAdminSession } from '@/lib/admin-session'
import type { AdminRole } from '@/lib/admin-session'

export async function updateAdminUser(
  targetId: string,
  fields: { role?: AdminRole; worker_name?: string | null; team_lead_id?: string | null }
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError

  const session = await getAdminSession()
  if (!session || session.role !== 'super_admin') {
    return { error: 'אין הרשאה' }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { error } = await db
    .from('admins')
    .update(fields)
    .eq('id', targetId)

  if (error) return { error: error.message }
  return {}
}

export async function addAdmin(email: string): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError

  const session = await getAdminSession()
  if (!session || session.role !== 'super_admin') {
    return { error: 'אין הרשאה' }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any

  // Find auth user by email
  const { data: users, error: userError } = await db.auth.admin.listUsers()
  if (userError) return { error: userError.message }

  const authUser = users.users.find((u: { email?: string }) => u.email === email)
  if (!authUser) return { error: 'משתמש עם מייל זה לא קיים במערכת האוטנטיקציה' }

  const { error } = await db.from('admins').insert({
    auth_user_id: authUser.id,
    email,
    role: 'developer',
  })

  if (error) {
    if (error.code === '23505') return { error: 'המשתמש כבר קיים כאדמין' }
    return { error: error.message }
  }
  return {}
}
