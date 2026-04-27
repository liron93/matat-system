'use client'

import { useState, useTransition } from 'react'
import { addTraining, deleteTraining } from '@/app/actions/admin'
import type { Training } from '@/types/database'

function formatDate(date: string) {
  return new Intl.DateTimeFormat('he-IL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date))
}

export function AddTrainingForm({
  projectId,
  trainings,
}: {
  projectId: string
  trainings: Training[]
}) {
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleAdd(formData: FormData) {
    setError(null)
    startTransition(async () => {
      const result = await addTraining(projectId, formData)
      if (result.error) {
        setError(result.error)
      } else {
        setShowForm(false)
      }
    })
  }

  function handleDelete(trainingId: string) {
    startTransition(async () => {
      await deleteTraining(trainingId, projectId)
    })
  }

  return (
    <div className="space-y-3">
      {trainings.length === 0 && !showForm && (
        <p className="text-sm text-gray-400 py-2">אין הדרכות עדיין</p>
      )}

      {trainings.map((training) => (
        <div key={training.id} className="flex items-start gap-3 rounded-lg border border-gray-200 px-3 py-2.5 bg-white">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-900">{training.title}</span>
              <span className="text-xs text-gray-400">{formatDate(training.created_at)}</span>
            </div>
            <a
              href={training.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-600 hover:underline truncate block mt-0.5"
            >
              {training.url}
            </a>
            {training.notes && (
              <p className="text-xs text-gray-500 mt-1">{training.notes}</p>
            )}
          </div>
          <button
            onClick={() => handleDelete(training.id)}
            disabled={isPending}
            className="shrink-0 text-gray-300 hover:text-red-400 transition-colors text-sm"
            title="מחק"
          >
            ✕
          </button>
        </div>
      ))}

      {showForm ? (
        <form action={handleAdd} className="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-3">
          <input type="hidden" name="type" value="link" />
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">כותרת</label>
            <input
              name="title"
              required
              autoFocus
              placeholder='למשל: "הדרכת ניהול תוכן"'
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">קישור / URL</label>
            <input
              name="url"
              type="url"
              required
              placeholder="https://drive.google.com/..."
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">הערות (אופציונלי)</label>
            <input
              name="notes"
              placeholder="למשל: הדרכה לניהול מוצרים בחנות"
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isPending}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isPending ? 'מוסיף...' : 'הוסף הדרכה'}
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
          + הוסף הדרכה
        </button>
      )}
    </div>
  )
}
