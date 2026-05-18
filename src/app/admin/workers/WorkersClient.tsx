'use client'

import { useState, useTransition } from 'react'
import { syncWorkersFromClickUp, toggleWorkerActive, setWorkerRole } from '@/app/actions/workers'

type WorkerRole = 'pm' | 'designer' | 'developer' | null

type Worker = {
  id: string
  name: string
  email: string | null
  avatar_url: string | null
  role: WorkerRole
  is_active: boolean
  clickup_user_id: string
}

const ROLE_OPTIONS: { value: WorkerRole; label: string }[] = [
  { value: null, label: '— ללא תפקיד —' },
  { value: 'pm', label: 'מנהל פרויקט' },
  { value: 'designer', label: 'מעצבת' },
  { value: 'developer', label: 'מפתח' },
]

export function WorkersClient({ initialWorkers }: { initialWorkers: Worker[] }) {
  const [workers, setWorkers] = useState<Worker[]>(initialWorkers)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [isSyncing, startSync] = useTransition()
  const [pendingId, setPendingId] = useState<string | null>(null)

  function handleSync() {
    setSyncMessage(null)
    setSyncError(null)
    startSync(async () => {
      const result = await syncWorkersFromClickUp()
      if (result.error) {
        setSyncError(result.error)
      } else {
        setSyncMessage(`סונכרנו ${result.synced} עובדים מ-ClickUp בהצלחה.`)
        window.location.reload()
      }
    })
  }

  async function handleToggle(worker: Worker) {
    if (pendingId) return
    setPendingId(worker.id)
    const next = !worker.is_active
    setWorkers((prev) => prev.map((w) => (w.id === worker.id ? { ...w, is_active: next } : w)))
    const result = await toggleWorkerActive(worker.id, next)
    if (result.error) {
      setWorkers((prev) => prev.map((w) => (w.id === worker.id ? { ...w, is_active: !next } : w)))
    }
    setPendingId(null)
  }

  async function handleRoleChange(worker: Worker, role: WorkerRole) {
    setWorkers((prev) => prev.map((w) => (w.id === worker.id ? { ...w, role } : w)))
    await setWorkerRole(worker.id, role)
  }

  const active = workers.filter((w) => w.is_active)
  const inactive = workers.filter((w) => !w.is_active)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">עובדים</h1>
          <p className="mt-1 text-sm text-gray-500">
            משיכה אוטומטית מ-ClickUp. עובד כבוי לא מופיע בדוחות ולא ניתן לשייך אליו פרויקטים.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSync}
          disabled={isSyncing}
          className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-60 transition-colors"
        >
          {isSyncing ? 'מסנכרן...' : 'רענן מ-ClickUp'}
        </button>
      </div>

      {syncError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {syncError}
        </div>
      )}
      {syncMessage && (
        <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {syncMessage}
        </div>
      )}

      {workers.length === 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
          <p className="text-gray-500 text-sm">לא נמצאו עובדים. לחץ &quot;רענן מ-ClickUp&quot; כדי למשוך את הרשימה.</p>
        </div>
      )}

      {active.length > 0 && (
        <section className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-700">פעילים ({active.length})</h2>
          </div>
          <ul className="divide-y divide-gray-100">
            {active.map((worker) => (
              <WorkerRow
                key={worker.id}
                worker={worker}
                onToggle={handleToggle}
                onRoleChange={handleRoleChange}
                isPending={pendingId === worker.id}
              />
            ))}
          </ul>
        </section>
      )}

      {inactive.length > 0 && (
        <section className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-400">כבויים ({inactive.length})</h2>
          </div>
          <ul className="divide-y divide-gray-100">
            {inactive.map((worker) => (
              <WorkerRow
                key={worker.id}
                worker={worker}
                onToggle={handleToggle}
                onRoleChange={handleRoleChange}
                isPending={pendingId === worker.id}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function WorkerRow({
  worker,
  onToggle,
  onRoleChange,
  isPending,
}: {
  worker: Worker
  onToggle: (w: Worker) => void
  onRoleChange: (w: Worker, role: WorkerRole) => void
  isPending: boolean
}) {
  return (
    <li className={`flex items-center gap-4 px-5 py-4 ${!worker.is_active ? 'opacity-50' : ''}`}>
      {worker.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={worker.avatar_url}
          alt={worker.name}
          className="h-9 w-9 rounded-full object-cover border border-gray-200 shrink-0"
        />
      ) : (
        <div className="h-9 w-9 rounded-full bg-gray-200 flex items-center justify-center text-sm font-semibold text-gray-600 shrink-0">
          {worker.name.charAt(0)}
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{worker.name}</p>
        {worker.email && (
          <p className="text-xs text-gray-400 truncate">{worker.email}</p>
        )}
      </div>

      {/* Role selector */}
      <select
        value={worker.role ?? ''}
        onChange={(e) => onRoleChange(worker, (e.target.value || null) as WorkerRole)}
        disabled={!worker.is_active}
        className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
      >
        {ROLE_OPTIONS.map((opt) => (
          <option key={String(opt.value)} value={opt.value ?? ''}>
            {opt.label}
          </option>
        ))}
      </select>

      {/* Active toggle */}
      <button
        type="button"
        onClick={() => onToggle(worker)}
        disabled={isPending}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 focus:outline-none ${
          worker.is_active ? 'bg-blue-600' : 'bg-gray-300'
        }`}
        aria-label={worker.is_active ? 'כבה עובד' : 'הפעל עובד'}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            worker.is_active ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </li>
  )
}
