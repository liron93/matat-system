'use client'

import { useState, useTransition } from 'react'
import { addUpdate } from '@/app/actions/admin'
import type { Update } from '@/types/database'

const TYPE_OPTIONS: { value: Update['type']; label: string }[] = [
  { value: 'status', label: 'סטטוס' },
  { value: 'milestone', label: 'אבן דרך' },
  { value: 'action', label: 'פעולה נדרשת' },
  { value: 'reminder', label: 'תזכורת' },
]

const TYPE_COLORS: Record<Update['type'], string> = {
  status: 'bg-blue-50 text-blue-700 border-blue-200',
  milestone: 'bg-green-50 text-green-700 border-green-200',
  action: 'bg-amber-50 text-amber-700 border-amber-200',
  reminder: 'bg-red-50 text-red-700 border-red-200',
}

function formatDateTime(date: string) {
  return new Intl.DateTimeFormat('he-IL', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

export function AddUpdateForm({
  projectId,
  updates,
}: {
  projectId: string
  updates: Update[]
}) {
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleAdd(formData: FormData) {
    setError(null)
    startTransition(async () => {
      const result = await addUpdate(projectId, formData)
      if (result.error) {
        setError(result.error)
      } else {
        setShowForm(false)
      }
    })
  }

  return (
    <div className="space-y-3">
      {updates.length === 0 && !showForm && (
        <p className="text-sm text-gray-400 py-2">אין עדכונים עדיין</p>
      )}

      {updates.map((update) => (
        <div key={update.id} className="flex gap-3">
          <div className="shrink-0 mt-1.5 w-2 h-2 rounded-full bg-gray-300" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium border ${TYPE_COLORS[update.type]}`}
              >
                {TYPE_OPTIONS.find((t) => t.value === update.type)?.label}
              </span>
              <time className="text-xs text-gray-400">
                {formatDateTime(update.created_at)}
              </time>
            </div>
            <p className="text-sm text-gray-700">{update.message}</p>
          </div>
        </div>
      ))}

      {showForm ? (
        <form
          action={handleAdd}
          className="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-3"
        >
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              סוג עדכון
            </label>
            <select
              name="type"
              defaultValue="status"
              className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              הודעה
            </label>
            <textarea
              name="message"
              required
              autoFocus
              rows={3}
              placeholder="הוסף עדכון עבור הלקוח..."
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isPending}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isPending ? 'שולח...' : 'הוסף עדכון'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900"
            >
              ביטול
            </button>
          </div>
        </form>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="text-sm text-blue-600 hover:text-blue-800 font-medium"
        >
          + הוסף עדכון
        </button>
      )}
    </div>
  )
}
