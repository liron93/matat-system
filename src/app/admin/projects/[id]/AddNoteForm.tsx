'use client'

import { useState, useTransition } from 'react'
import { addNote } from '@/app/actions/admin'
import type { InternalNote } from '@/types/database'

function formatDateTime(date: string) {
  return new Intl.DateTimeFormat('he-IL', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

export function AddNoteForm({
  projectId,
  notes,
}: {
  projectId: string
  notes: InternalNote[]
}) {
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleAdd(formData: FormData) {
    setError(null)
    startTransition(async () => {
      const result = await addNote(projectId, formData)
      if (result.error) {
        setError(result.error)
      } else {
        setShowForm(false)
      }
    })
  }

  return (
    <div className="space-y-3">
      {notes.length === 0 && !showForm && (
        <p className="text-sm text-gray-400 py-2">אין הערות פנימיות עדיין</p>
      )}

      {notes.map((note) => (
        <div key={note.id} className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-amber-800">{note.author}</span>
            <time className="text-xs text-amber-600">{formatDateTime(note.created_at)}</time>
          </div>
          <p className="text-sm text-amber-900 leading-relaxed whitespace-pre-wrap">
            {note.content}
          </p>
        </div>
      ))}

      {showForm ? (
        <form action={handleAdd} className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">שם (כותב ההערה)</label>
            <input
              name="author"
              required
              autoFocus
              placeholder="שם..."
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">הערה</label>
            <textarea
              name="content"
              required
              rows={3}
              placeholder="הערה פנימית לצוות..."
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400 resize-none"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isPending}
              className="rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-60"
            >
              {isPending ? 'שומר...' : 'הוסף הערה'}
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
          className="text-sm text-amber-600 hover:text-amber-800 font-medium"
        >
          + הוסף הערה פנימית
        </button>
      )}
    </div>
  )
}
