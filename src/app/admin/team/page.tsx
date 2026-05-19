import { createAdminClient } from '@/lib/supabase/admin'
import { requireRole } from '@/lib/require-role'
import { ROLE_LABEL, type AdminRole } from '@/lib/admin-session'
import { TeamClient } from './TeamClient'

export default async function AdminTeamPage() {
  const session = await requireRole(['super_admin'])

  const db = createAdminClient()
  const { data } = await db
    .from('admins')
    .select('id, email, role, worker_name, team_lead_id')
    .order('role')
    .order('email')

  type AdminRow = {
    id: string
    email: string
    role: AdminRole
    worker_name: string | null
    team_lead_id: string | null
  }

  const admins = (data ?? []) as AdminRow[]

  const byRole = ROLE_LABEL

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">ניהול גישה</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          הגדרת תפקידים, שיוך עובדים וצוותים למשתמשי הממשק.
        </p>
      </div>

      {/* Role legend */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(Object.entries(byRole) as [AdminRole, string][]).map(([role, label]) => (
          <div key={role} className="rounded-xl border border-gray-200 bg-white p-3 text-center shadow-sm">
            <p className="font-semibold text-gray-900 text-sm">{label}</p>
            <p className="text-xs text-gray-400 mt-1">
              {role === 'developer' && 'פרויקטים שלו · Figma · הגדרות'}
              {role === 'team_lead' && 'צוות שלו · דוחות'}
              {role === 'pm' && 'כל הלשוניות · פרויקטים שלו'}
              {role === 'super_admin' && 'גישה מלאה לכל'}
            </p>
          </div>
        ))}
      </div>

      <TeamClient admins={admins} currentSessionId={session.id} />
    </div>
  )
}
