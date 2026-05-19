'use client'

import { useState, useTransition } from 'react'
import { updateAdminUser, addAdmin } from '@/app/actions/team'
import { ROLE_LABEL, type AdminRole } from '@/lib/admin-session'

type AdminRow = {
  id: string
  email: string
  role: AdminRole
  worker_name: string | null
  team_lead_id: string | null
}

const ROLES: AdminRole[] = ['developer', 'team_lead', 'pm', 'super_admin']

function AdminCard({
  admin,
  allAdmins,
  currentSessionId,
}: {
  admin: AdminRow
  allAdmins: AdminRow[]
  currentSessionId: string
}) {
  const [role, setRole] = useState<AdminRole>(admin.role)
  const [workerName, setWorkerName] = useState(admin.worker_name ?? '')
  const [teamLeadId, setTeamLeadId] = useState(admin.team_lead_id ?? '')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const isSelf = admin.id === currentSessionId
  const teamLeads = allAdmins.filter((a) => a.role === 'team_lead' && a.id !== admin.id)

  function handleSave() {
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const result = await updateAdminUser(admin.id, {
        role,
        worker_name: workerName.trim() || null,
        team_lead_id: teamLeadId || null,
      })
      if (result.error) {
        setError(result.error)
      } else {
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      }
    })
  }

  return (
    <div className={`bg-white rounded-2xl border p-5 shadow-sm ${isSelf ? 'border-blue-200' : 'border-gray-200'}`}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="font-semibold text-gray-900 text-sm">{admin.email}</p>
          {isSelf && <span className="text-xs text-blue-600 font-medium">אתה</span>}
        </div>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
          role === 'super_admin' ? 'bg-purple-100 text-purple-700' :
          role === 'pm' ? 'bg-blue-100 text-blue-700' :
          role === 'team_lead' ? 'bg-amber-100 text-amber-700' :
          'bg-gray-100 text-gray-700'
        }`}>
          {ROLE_LABEL[role]}
        </span>
      </div>

      <div className="space-y-3">
        {/* Role */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">תפקיד</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as AdminRole)}
            disabled={isSelf}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-400"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>{ROLE_LABEL[r]}</option>
            ))}
          </select>
          {isSelf && <p className="text-xs text-gray-400 mt-1">לא ניתן לשנות את התפקיד של עצמך</p>}
        </div>

        {/* Worker name */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">
            שם עובד
            <span className="mr-1 font-normal text-gray-400">(חייב להיות זהה לשם בפרויקטים)</span>
          </label>
          <input
            value={workerName}
            onChange={(e) => setWorkerName(e.target.value)}
            placeholder="לדוגמה: ישראל ישראלי"
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Team lead assignment (for developers) */}
        {(role === 'developer') && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">ראש צוות</label>
            <select
              value={teamLeadId}
              onChange={(e) => setTeamLeadId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="">— ללא ראש צוות —</option>
              {teamLeads.map((tl) => (
                <option key={tl.id} value={tl.id}>
                  {tl.worker_name ?? tl.email}
                </option>
              ))}
            </select>
          </div>
        )}

        {error && (
          <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            {isPending ? 'שומר...' : 'שמור'}
          </button>
          {saved && <span className="text-xs text-green-600 font-medium">✓ נשמר</span>}
        </div>
      </div>
    </div>
  )
}

export function TeamClient({
  admins,
  currentSessionId,
}: {
  admins: AdminRow[]
  currentSessionId: string
}) {
  const [newEmail, setNewEmail] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [addSuccess, setAddSuccess] = useState(false)
  const [isAdding, startAdding] = useTransition()

  function handleAdd() {
    if (!newEmail.trim()) return
    setAddError(null)
    setAddSuccess(false)
    startAdding(async () => {
      const result = await addAdmin(newEmail.trim())
      if (result.error) {
        setAddError(result.error)
      } else {
        setAddSuccess(true)
        setNewEmail('')
        setTimeout(() => setAddSuccess(false), 3000)
      }
    })
  }

  return (
    <div className="space-y-6">
      {/* Add new admin */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h2 className="text-base font-semibold text-gray-900 mb-3">הוספת משתמש אדמין</h2>
        <p className="text-sm text-gray-500 mb-4">
          המשתמש חייב להיות רשום קודם במערכת (כלקוח או דרך Supabase Auth).
          לאחר ההוספה ניתן לשנות את התפקיד.
        </p>
        <div className="flex gap-3">
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="כתובת מייל..."
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={isAdding || !newEmail.trim()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isAdding ? 'מוסיף...' : '+ הוסף'}
          </button>
        </div>
        {addError && <p className="mt-2 text-sm text-red-600">{addError}</p>}
        {addSuccess && <p className="mt-2 text-sm text-green-600 font-medium">✓ המשתמש נוסף בהצלחה — רענן את העמוד לצפייה</p>}
      </div>

      {/* Admin list */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {admins.map((admin) => (
          <AdminCard
            key={admin.id}
            admin={admin}
            allAdmins={admins}
            currentSessionId={currentSessionId}
          />
        ))}
      </div>

      {admins.length === 0 && (
        <p className="text-center py-10 text-gray-400">אין משתמשי אדמין</p>
      )}
    </div>
  )
}
