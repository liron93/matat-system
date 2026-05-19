import { redirect } from 'next/navigation'
import { getAdminSession, type AdminRole } from './admin-session'

export async function requireRole(allowed: AdminRole[]) {
  const session = await getAdminSession()
  if (!session || !allowed.includes(session.role)) {
    redirect('/admin/projects')
  }
  return session
}
