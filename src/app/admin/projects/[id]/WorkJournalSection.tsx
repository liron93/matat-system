'use client'

import { useState, useTransition } from 'react'
import {
  addWorkJournalEntry,
  deleteWorkJournalEntry,
  sendWeeklyProjectReport,
  syncTeamsMessages,
} from '@/app/actions/admin'
import type { Project, ProjectLaunchApproval, WorkJournalEntry } from '@/types/database'

function formatDate(date: string) {
  return new Intl.DateTimeFormat('he-IL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(date))
}

function formatDateTime(date: string | null) {
  if (!date) return '—'
  return new Intl.DateTimeFormat('he-IL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

export function WorkJournalSection({
  project,
  entries,
  launchApproval,
  activeWorkers = [],
}: {
  project: Project
  entries: WorkJournalEntry[]
  launchApproval: ProjectLaunchApproval | null
  activeWorkers?: Array<{ id: string; name: string; role: string | null }>
}) {
  const [entryError, setEntryError] = useState<string | null>(null)
  const [entrySaved, setEntrySaved] = useState(false)
  const [reportMessage, setReportMessage] = useState<string | null>(null)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [isSavingEntry, startSavingEntry] = useTransition()
  const [isSendingReport, startSendingReport] = useTransition()
  const [isSyncing, startSyncTransition] = useTransition()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  function handleAddEntry(formData: FormData) {
    setEntryError(null)
    setEntrySaved(false)
    startSavingEntry(async () => {
      const result = await addWorkJournalEntry(project.id, formData)
      if (result.error) {
        setEntryError(result.error)
        return
      }

      setEntrySaved(true)
      setTimeout(() => setEntrySaved(false), 3000)
    })
  }

  function handleSendReport() {
    setReportMessage(null)
    startSendingReport(async () => {
      const result = await sendWeeklyProjectReport(project.id)
      setReportMessage(result.error ?? result.success ?? null)
    })
  }

  function handleSyncTeams() {
    setSyncMessage(null)
    startSyncTransition(async () => {
      const result = await syncTeamsMessages(project.id)
      setSyncMessage(result.error ?? result.success ?? null)
    })
  }

  function handleDelete(entryId: string) {
    setDeletingId(entryId)
    startSavingEntry(async () => {
      const result = await deleteWorkJournalEntry(entryId, project.id)
      if (result.error) {
        setReportMessage(result.error)
      }
      setDeletingId(null)
    })
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-sky-950">שליחת דוח שבועי ללקוח</h3>
              <p className="mt-1 text-sm text-sky-900/80">
                הדוח נבנה אוטומטית מכל רשומות יומן העבודה של 7 הימים האחרונים.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSendReport}
              disabled={isSendingReport}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
            >
              {isSendingReport ? 'שולח...' : 'שלח דוח שבועי'}
            </button>
          </div>
          {reportMessage && (
            <p className="mt-3 text-sm text-sky-950">{reportMessage}</p>
          )}
        </div>

        {project.teams_group_id && (
          <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-violet-950">סנכרון מ-Teams</h3>
                <p className="mt-1 text-sm text-violet-900/80">
                  מייבא הודעות בפורמט DD.MM מהערוץ, מסנן דרך Claude ושומר ביומן.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSyncTeams}
                disabled={isSyncing}
                className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
              >
                {isSyncing ? 'מסנכרן...' : 'סנכרן מ-Teams'}
              </button>
            </div>
            {syncMessage && (
              <p className="mt-3 text-sm text-violet-950">{syncMessage}</p>
            )}
          </div>
        )}

        <div className={`rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 ${!project.teams_group_id ? 'lg:col-start-3' : ''}`}>
          <h3 className="text-sm font-semibold text-emerald-950">אישור עלייה לאוויר</h3>
          {!launchApproval && (
            <p className="mt-2 text-sm text-emerald-900/80">
              מייל האישור ייווצר אוטומטית כשהפרויקט יעבור לסטטוס &quot;עלייה לאוויר&quot;.
            </p>
          )}
          {launchApproval && (
            <div className="mt-2 space-y-2 text-sm text-emerald-950">
              <p>מייל נשלח: {formatDateTime(launchApproval.email_sent_at)}</p>
              <p>סטטוס: {launchApproval.approved ? 'אושר על ידי הלקוח' : 'ממתין לאישור הלקוח'}</p>
              <p>שם מאשר: {launchApproval.full_name ?? '—'}</p>
              <p>אושר בתאריך: {formatDateTime(launchApproval.approved_at)}</p>
            </div>
          )}
        </div>
      </div>


      <form action={handleAddEntry} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-gray-900">הוספת רשומת יומן עבודה</h3>
          {entrySaved && <span className="text-sm font-medium text-green-600">✓ נשמר</span>}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">שם עובד</label>
            {activeWorkers.length > 0 ? (
              <select
                name="worker_name"
                defaultValue={project.developer_name ?? project.pm_name ?? ''}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                required
              >
                <option value="">— בחר עובד —</option>
                {activeWorkers.map((w) => (
                  <option key={w.id} value={w.name}>{w.name}</option>
                ))}
              </select>
            ) : (
              <input
                name="worker_name"
                defaultValue={project.developer_name ?? project.pm_name ?? ''}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                required
              />
            )}
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">תאריך</label>
            <input
              name="entry_date"
              type="date"
              defaultValue={new Date().toISOString().slice(0, 10)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              required
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">עבודות שבוצעו</label>
          <textarea
            name="work_items"
            rows={5}
            required
            placeholder={'כל שורה היא משימה אחת\nלדוגמה:\nהשלמת חיבור לסליקה\nתיקון רספונסיביות בדף מוצר'}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-y"
          />
        </div>

        {entryError && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {entryError}
          </p>
        )}

        <button
          type="submit"
          disabled={isSavingEntry}
          className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
        >
          {isSavingEntry ? 'שומר...' : 'הוסף לרשומות'}
        </button>
      </form>

      <div className="space-y-3">
        {entries.length === 0 && (
          <p className="text-sm text-gray-500">אין עדיין רשומות ביומן העבודה לפרויקט הזה.</p>
        )}

        {entries.map((entry) => {
          const items = Array.isArray(entry.work_items) ? entry.work_items : []
          return (
            <div key={entry.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{entry.worker_name}</p>
                  <p className="text-xs text-gray-500">{formatDate(entry.entry_date)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(entry.id)}
                  disabled={deletingId === entry.id}
                  className="text-sm text-red-600 hover:text-red-800 disabled:opacity-60"
                >
                  {deletingId === entry.id ? 'מוחק...' : 'מחק'}
                </button>
              </div>
              <ul className="mt-3 space-y-2 text-sm text-gray-700">
                {items.map((item, index) => (
                  <li key={`${entry.id}-${index}`} className="rounded-lg bg-gray-50 px-3 py-2">
                    {String(item)}
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </div>
  )
}
