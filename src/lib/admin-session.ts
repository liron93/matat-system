import { cache } from 'react'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAuthUser } from '@/lib/queries/portal'
import type { AdminRole } from '@/lib/admin-roles'
import {
  ADMIN_HEADER,
  isAdminPayload,
  verifyPayload,
} from '@/lib/session-headers'

// Re-export so existing imports from this file keep working
export type { AdminRole } from '@/lib/admin-roles'
export { ROLE_LABEL } from '@/lib/admin-roles'

export interface AdminSession {
  id: string
  email: string
  role: AdminRole
  worker_name: string | null
  team_member_names: string[]
}

export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  // The middleware already resolved the admin row (it has to, in order to guard
  // /admin) and forwarded it as a signed, session-bound header. Verifying it
  // here avoids repeating those queries on every single navigation.
  const headerStore = await headers()
  const forwarded = await verifyPayload<unknown>(headerStore.get(ADMIN_HEADER))
  if (isAdminPayload(forwarded)) return { ...forwarded }

  // Fallback: nothing verifiable (e.g. a server action, a route the matcher
  // skips, or a tampered header). Fall back to the authoritative lookup.
  const user = await getAuthUser()
  if (!user) return null

  const db = createAdminClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (db as any)
    .from('admins')
    .select('id, email, role, worker_name')
    .eq('auth_user_id', user.id)
    .maybeSingle() as { data: { id: string; email: string; role: string; worker_name: string | null } | null }

  if (!data) return null

  let team_member_names: string[] = []
  if (data.role === 'team_lead') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: members } = await (db as any)
      .from('admins')
      .select('worker_name')
      .eq('team_lead_id', data.id)
      .not('worker_name', 'is', null) as { data: { worker_name: string | null }[] | null }

    team_member_names = (members ?? [])
      .map((m) => m.worker_name)
      .filter(Boolean) as string[]
  }

  return {
    id: data.id,
    email: data.email,
    role: data.role as AdminRole,
    worker_name: data.worker_name,
    team_member_names,
  }
})

export interface ProjectFilter {
  field: 'developer_name' | 'pm_name' | null
  names: string[] | null
}

export function getProjectFilter(session: AdminSession): ProjectFilter {
  switch (session.role) {
    case 'super_admin':
      return { field: null, names: null }
    case 'pm':
      return { field: 'pm_name', names: session.worker_name ? [session.worker_name] : [] }
    case 'developer':
      return { field: 'developer_name', names: session.worker_name ? [session.worker_name] : [] }
    case 'team_lead': {
      const names = [session.worker_name, ...session.team_member_names].filter(Boolean) as string[]
      return { field: 'developer_name', names }
    }
  }
}

// Nav items each role can see
export const NAV_ITEMS: { href: string; label: string; roles: AdminRole[] }[] = [
  { href: '/admin/projects',  label: 'פרויקטים',   roles: ['developer', 'team_lead', 'pm', 'super_admin'] },
  { href: '/admin/checklist', label: 'צ׳קליסט',    roles: ['pm', 'super_admin'] },
  { href: '/admin/kanban',    label: 'קנבאן',       roles: ['pm', 'super_admin'] },
  { href: '/admin/reports',   label: 'דוחות',       roles: ['team_lead', 'pm', 'super_admin'] },
  { href: '/admin/workers',   label: 'עובדים',      roles: ['pm', 'super_admin'] },
  { href: '/admin/clients',   label: 'לקוחות',      roles: ['pm', 'super_admin'] },
  { href: '/admin/emails',    label: 'מיילים',      roles: ['pm', 'super_admin'] },
  { href: '/admin/faq',       label: 'FAQ',          roles: ['pm', 'super_admin'] },
  { href: '/admin/tutorials', label: 'סרטונים',     roles: ['pm', 'super_admin'] },
  { href: '/admin/figma',     label: 'Figma',        roles: ['developer', 'team_lead', 'pm', 'super_admin'] },
  { href: '/admin/settings',  label: 'הגדרות',      roles: ['developer', 'team_lead', 'pm', 'super_admin'] },
  { href: '/admin/team',      label: 'ניהול גישה',  roles: ['super_admin'] },
]
