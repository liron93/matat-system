'use client'

import { useState, useTransition } from 'react'
import { addTask, deleteTask } from '@/app/actions/admin'
import { completeTask } from '@/app/actions/tasks'
import type { ClientTask } from '@/types/database'

interface TaskRow extends ClientTask {
  completed_by: string | null
}

function formatDate(date: string | null) {
  if (!date) return null
  return new Intl.DateTimeFormat('he-IL', { month: 'short', day: 'numeric' }).format(new Date(date))
}

function completedByLabel(by: string | null) {
  if (by === 'client') return 'ע"י לקוח'
  if (by === 'admin') return 'ע"י צוות'
  return ''
}

export function AddTaskForm({
  projectId,
  tasks,
}: {
  projectId: string
  tasks: TaskRow[]
}) {
  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>(
    Object.fromEntries(tasks.map((t) => [t.id, t.is_completed]))
  )
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  function handleToggle(taskId: string) {
    const current = completedMap[taskId] ?? false
    const next = !current
    setCompletedMap((prev) => ({ ...prev, [taskId]: next }))
    startTransition(async () => {
      const result = await completeTask(taskId, next, 'admin')
      if (result.error) setCompletedMap((prev) => ({ ...prev, [taskId]: current }))
    })
  }

  function handleAdd(formData: FormData) {
    setError(null)
    startTransition(async () => {
      const result = await addTask(projectId, formData)
      if (result.error) setError(result.error)
      else setShowForm(false)
    })
  }

  function handleDelete(taskId: string) {
    setDeletingId(taskId)
    startTransition(async () => {
      await deleteTask(taskId, projectId)
      setDeletingId(null)
    })
  }

  return (
    <div className="space-y-2">
      {tasks.length === 0 && !showForm && (
        <p className="text-sm text-gray-400 py-2">אין משימות עדיין</p>
      )}

      {tasks.map((task) => {
        const isCompleted = completedMap[task.id] ?? false
        return (
          <div
            key={task.id}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
              isCompleted ? 'border-gray-100 bg-gray-50' :
              task.is_urgent ? 'border-red-100 bg-red-50' : 'border-gray-200 bg-white'
            }`}
          >
            {/* Checkbox */}
            <button
              onClick={() => handleToggle(task.id)}
              disabled={isPending}
              className={`shrink-0 flex h-5 w-5 items-center justify-center rounded border-2 transition-colors ${
                isCompleted ? 'bg-green-500 border-green-500' : 'border-gray-300 bg-white hover:border-green-400'
              }`}
              title={isCompleted ? 'סמן כלא הושלם' : 'סמן כהושלם'}
            >
              {isCompleted && (
                <svg className="h-3 w-3 text-white" viewBox="0 0 12 12" fill="none">
                  <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </button>

            <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
              <span className={`text-sm ${isCompleted ? 'line-through text-gray-400' : 'text-gray-800'}`}>
                {task.title}
              </span>
              {task.is_urgent && !isCompleted && (
                <span className="shrink-0 rounded-full bg-red-100 px-1.5 py-0.5 text-xs text-red-700">דחוף</span>
              )}
              {task.due_date && (
                <span className="shrink-0 text-xs text-gray-400">{formatDate(task.due_date)}</span>
              )}
              {isCompleted && (
                <span className="shrink-0 text-xs text-green-600">
                  ✓ הושלם {completedByLabel(task.completed_by)}
                </span>
              )}
            </div>

            <button
              onClick={() => handleDelete(task.id)}
              disabled={deletingId === task.id}
              className="shrink-0 text-gray-300 hover:text-red-500 transition-colors text-sm disabled:opacity-40"
              title="מחק משימה"
            >
              ✕
            </button>
          </div>
        )
      })}

      {showForm ? (
        <form action={handleAdd} className="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-3">
          <input
            name="title"
            required
            autoFocus
            placeholder="תאור המשימה..."
            className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <div className="flex items-center gap-3 flex-wrap">
            <label className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" name="is_urgent" value="true" className="rounded" />
              דחוף
            </label>
            <label className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" name="client_can_complete" value="true" className="rounded" />
              לקוח יכול לסמן כהושלם
            </label>
            <div className="flex items-center gap-1.5">
              <label className="text-sm text-gray-700">תאריך יעד:</label>
              <input
                name="due_date"
                type="date"
                className="rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={isPending}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {isPending ? 'מוסיף...' : 'הוסף'}
            </button>
            <button type="button" onClick={() => setShowForm(false)}
              className="rounded-md px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">
              ביטול
            </button>
          </div>
        </form>
      ) : (
        <button onClick={() => setShowForm(true)}
          className="text-sm text-blue-600 hover:text-blue-800 font-medium">
          + הוסף משימה
        </button>
      )}
    </div>
  )
}
