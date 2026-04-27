'use client'

import { useState, useTransition } from 'react'
import { completeTask, clientAddTask, submitTaskClientResponse } from '@/app/actions/tasks'

type TaskListItem = {
  id: string
  title: string
  is_completed: boolean
  completed_by: string | null
  is_urgent: boolean
  due_date: string | null
  client_note: string | null
  client_can_complete: boolean
}

function formatDate(date: string | null): string {
  if (!date) return ''
  return new Intl.DateTimeFormat('he-IL', { month: 'short', day: 'numeric' }).format(new Date(date))
}

function isOverdue(dueDate: string | null): boolean {
  if (!dueDate) return false
  return new Date(dueDate) < new Date()
}

function completedByLabel(by: string | null): string {
  if (by === 'admin') return 'הושלם ע"י הצוות'
  if (by === 'client') return 'הושלם על ידך'
  return 'הושלם'
}

export function TaskList({
  tasks,
  projectId,
}: {
  tasks: TaskListItem[]
  projectId: string
}) {
  const [openNoteMap, setOpenNoteMap] = useState<Record<string, boolean>>({})
  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>(
    Object.fromEntries(tasks.map((t) => [t.id, t.is_completed]))
  )
  const [notesMap, setNotesMap] = useState<Record<string, string>>(
    Object.fromEntries(tasks.map((t) => [t.id, t.client_note ?? '']))
  )
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())
  const [notePendingIds, setNotePendingIds] = useState<Set<string>>(new Set())
  const [noteStatusMap, setNoteStatusMap] = useState<Record<string, 'idle' | 'saved' | 'error'>>({})
  const [newTitle, setNewTitle] = useState('')
  const [addPending, setAddPending] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  function handleToggle(taskId: string) {
    if (pendingIds.has(taskId)) return
    const current = completedMap[taskId] ?? false
    const next = !current

    setCompletedMap((prev) => ({ ...prev, [taskId]: next }))
    setPendingIds((prev) => new Set(prev).add(taskId))

    startTransition(async () => {
      const result = await completeTask(taskId, next, 'client')
      if (result.error) {
        setCompletedMap((prev) => ({ ...prev, [taskId]: current }))
      }
      setPendingIds((prev) => {
        const s = new Set(prev)
        s.delete(taskId)
        return s
      })
    })
  }

  async function handleAddTask() {
    const title = newTitle.trim()
    if (!title) return
    setAddError(null)
    setAddPending(true)
    const result = await clientAddTask(projectId, title)
    setAddPending(false)
    if (result.error) {
      setAddError(result.error)
    } else {
      setNewTitle('')
    }
  }

  function handleSaveTaskResponse(task: TaskListItem, markCompleted: boolean) {
    if (notePendingIds.has(task.id)) return
    const note = (notesMap[task.id] ?? '').trim()
    if (!note) {
      setNoteStatusMap((prev) => ({ ...prev, [task.id]: 'error' }))
      return
    }

    setNotePendingIds((prev) => new Set(prev).add(task.id))
    setNoteStatusMap((prev) => ({ ...prev, [task.id]: 'idle' }))

    startTransition(async () => {
      const result = await submitTaskClientResponse(task.id, note, markCompleted)

      if (result.error) {
        setNoteStatusMap((prev) => ({ ...prev, [task.id]: 'error' }))
      } else {
        setNoteStatusMap((prev) => ({ ...prev, [task.id]: 'saved' }))
        if (markCompleted) {
          setCompletedMap((prev) => ({ ...prev, [task.id]: true }))
        }
      }

      setNotePendingIds((prev) => {
        const s = new Set(prev)
        s.delete(task.id)
        return s
      })
    })
  }

  const pending = tasks.filter((t) => !completedMap[t.id])
  const completed = tasks.filter((t) => completedMap[t.id])

  return (
    <div className="space-y-6">
      {/* Add task */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <p className="text-sm font-medium text-gray-700 mb-2">הוסף משימה חדשה</p>
        <div className="flex gap-2">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddTask()}
            placeholder="תיאור המשימה..."
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            onClick={handleAddTask}
            disabled={!newTitle.trim() || addPending}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            {addPending ? 'מוסיף...' : 'הוסף'}
          </button>
        </div>
        {addError && <p className="text-sm text-red-600 mt-2">{addError}</p>}
      </div>

      {tasks.length === 0 ? (
        <div className="text-center py-10">
          <span className="text-4xl">🎉</span>
          <p className="mt-3 text-gray-600 font-medium">אין משימות פתוחות כרגע</p>
          <p className="text-sm text-gray-400 mt-1">הוסיפו משימה למעלה או המתינו לצוות שיקצה לכם משימות</p>
        </div>
      ) : (
        <>
          {/* Pending tasks */}
          {pending.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                ממתין לטיפול ({pending.length})
              </h2>
              <div className="space-y-2">
                {pending.map((task) => {
                  const overdue = isOverdue(task.due_date)
                  const loading = pendingIds.has(task.id)
                  const notePending = notePendingIds.has(task.id)
                  const noteStatus = noteStatusMap[task.id] ?? 'idle'
                  const noteOpen = openNoteMap[task.id] ?? false
                  return (
                    <div
                      key={task.id}
                      onClick={() => task.client_can_complete && handleToggle(task.id)}
                      className={`flex items-start gap-4 bg-white rounded-xl border p-4 transition-colors ${
                        task.is_urgent ? 'border-red-200' : overdue ? 'border-amber-200' : 'border-gray-200'
                      } ${loading ? 'opacity-60' : ''} ${task.client_can_complete ? 'cursor-pointer hover:bg-gray-50' : 'cursor-default'}`}
                    >
                      <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors ${
                        completedMap[task.id] ? 'bg-green-500 border-green-500' : task.client_can_complete ? 'border-gray-300 bg-white' : 'border-gray-200 bg-gray-50'
                      }`}>
                        {completedMap[task.id] && (
                          <svg className="h-3 w-3 text-white" viewBox="0 0 12 12" fill="none">
                            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 leading-snug">{task.title}</p>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          {task.is_urgent && (
                            <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 border border-red-200">דחוף</span>
                          )}
                          {task.due_date && (
                            <span className={`text-xs ${overdue ? 'text-amber-600 font-medium' : 'text-gray-400'}`}>
                              {overdue ? '⚠️ פג תוקף: ' : 'עד '}{formatDate(task.due_date)}
                            </span>
                          )}
                          {!task.client_can_complete && (
                            <span className="text-xs text-gray-400">הצוות יסמן כהושלם</span>
                          )}
                        </div>

                        <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenNoteMap((prev) => ({ ...prev, [task.id]: !(prev[task.id] ?? false) }))
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                          >
                            <span>{noteOpen ? 'סגור הערה' : 'הוסף הערה לצוות'}</span>
                            <span className="text-[10px]">{noteOpen ? '▲' : '▼'}</span>
                          </button>
                          {!noteOpen && (notesMap[task.id] ?? '').trim().length > 0 && (
                            <span className="mr-2 text-xs text-gray-500">יש הערה שמורה</span>
                          )}

                          {noteOpen && (
                            <div className="mt-2 rounded-lg border border-gray-200 bg-gray-50 p-2">
                              <label className="block text-xs text-gray-600 mb-1">
                                הערה לצוות על המשימה (תישלח במייל)
                              </label>
                              <textarea
                                value={notesMap[task.id] ?? ''}
                                onChange={(e) =>
                                  setNotesMap((prev) => ({ ...prev, [task.id]: e.target.value }))
                                }
                                rows={3}
                                placeholder="לדוגמה: סיימתי את המשימה והעליתי קבצים..."
                                className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                              />
                              <div className="mt-2 flex items-center gap-2">
                                <button
                                  onClick={() => handleSaveTaskResponse(task, false)}
                                  disabled={notePending}
                                  className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-60"
                                >
                                  {notePending ? 'שולח...' : 'שלח הערה'}
                                </button>
                                {task.client_can_complete && (
                                  <button
                                    onClick={() => handleSaveTaskResponse(task, true)}
                                    disabled={notePending}
                                    className="rounded-md bg-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60"
                                  >
                                    {notePending ? 'שולח...' : 'שלח וסמן כהושלם'}
                                  </button>
                                )}
                                {noteStatus === 'saved' && (
                                  <span className="text-xs text-green-600">התגובה נשלחה</span>
                                )}
                                {noteStatus === 'error' && (
                                  <span className="text-xs text-red-600">שגיאה בשליחה</span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Completed tasks */}
          {completed.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">
                הושלמו ({completed.length})
              </h2>
              <div className="space-y-2">
                {completed.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => handleToggle(task.id)}
                    className="flex items-start gap-4 bg-gray-50 rounded-xl border border-gray-100 p-4 cursor-pointer hover:bg-gray-100 transition-colors opacity-70"
                  >
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 bg-green-500 border-green-500">
                      <svg className="h-3 w-3 text-white" viewBox="0 0 12 12" fill="none">
                        <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-gray-500 line-through leading-snug">{task.title}</p>
                      <p className="text-xs text-green-600 mt-0.5">{completedByLabel(task.completed_by)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
