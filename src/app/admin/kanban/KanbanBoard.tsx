'use client'

import { useState, useTransition } from 'react'
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd'
import Link from 'next/link'
import { moveProjectStage } from '@/app/actions/admin'
import type { Project } from '@/types/database'

const STAGES = [
  { number: 1, name: 'קליטת פרויקט', color: 'border-gray-300', headerColor: 'bg-gray-100 text-gray-700' },
  { number: 2, name: 'עיצוב', color: 'border-purple-300', headerColor: 'bg-purple-100 text-purple-700' },
  { number: 3, name: 'התחלת פיתוח', color: 'border-indigo-300', headerColor: 'bg-indigo-100 text-indigo-700' },
  { number: 4, name: 'פיתוח', color: 'border-blue-300', headerColor: 'bg-blue-100 text-blue-700' },
  { number: 5, name: 'בדיקות QA', color: 'border-cyan-300', headerColor: 'bg-cyan-100 text-cyan-700' },
  { number: 6, name: 'בדיקת עיצוב', color: 'border-teal-300', headerColor: 'bg-teal-100 text-teal-700' },
  { number: 7, name: 'בדיקה סופית', color: 'border-yellow-300', headerColor: 'bg-yellow-100 text-yellow-700' },
  { number: 8, name: 'עלייה לאוויר', color: 'border-green-300', headerColor: 'bg-green-100 text-green-700' },
]

type ProjectWithClient = Project & {
  clients: { name: string; company_name: string | null } | null
}

function formatDate(date: string | null) {
  if (!date) return null
  return new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short' }).format(
    new Date(date)
  )
}

function isOverdue(project: ProjectWithClient) {
  if (!project.estimated_end || project.status === 'completed') return false
  return new Date(project.estimated_end) < new Date()
}

export function KanbanBoard({ initialProjects }: { initialProjects: ProjectWithClient[] }) {
  const [projects, setProjects] = useState(initialProjects)
  const [stageError, setStageError] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  // Group by stage
  const columns: Record<number, ProjectWithClient[]> = {}
  for (const s of STAGES) columns[s.number] = []
  for (const p of projects) {
    if (columns[p.current_stage]) columns[p.current_stage].push(p)
  }

  function onDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result
    if (!destination) return
    const fromStage = parseInt(source.droppableId)
    const toStage = parseInt(destination.droppableId)
    if (fromStage === toStage && source.index === destination.index) return

    // Optimistic update
    setProjects((prev) =>
      prev.map((p) =>
        p.id === draggableId ? { ...p, current_stage: toStage } : p
      )
    )

    startTransition(async () => {
      const result = await moveProjectStage(draggableId, toStage)
      if (result.error) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === draggableId ? { ...p, current_stage: fromStage } : p
          )
        )
        setStageError(result.error)
        setTimeout(() => setStageError(null), 6000)
      }
    })
  }

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      {stageError && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span className="shrink-0">⛔</span>
          <span>{stageError}</span>
        </div>
      )}
      <div className="flex gap-3 overflow-x-auto pb-4" style={{ minHeight: '70vh' }}>
        {STAGES.map((stage) => {
          const cards = columns[stage.number]
          return (
            <div
              key={stage.number}
              className={`flex-shrink-0 w-52 rounded-xl border-2 ${stage.color} bg-white flex flex-col`}
            >
              {/* Column header */}
              <div className={`rounded-t-lg px-3 py-2 flex items-center justify-between ${stage.headerColor}`}>
                <span className="text-xs font-semibold leading-tight">{stage.name}</span>
                <span className="text-xs font-bold opacity-60">{cards.length}</span>
              </div>

              {/* Cards */}
              <Droppable droppableId={String(stage.number)}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`flex-1 p-2 space-y-2 transition-colors rounded-b-lg ${
                      snapshot.isDraggingOver ? 'bg-blue-50' : ''
                    }`}
                  >
                    {cards.map((project, index) => {
                      const overdue = isOverdue(project)
                      const endDate = formatDate(project.estimated_end)

                      return (
                        <Draggable
                          key={project.id}
                          draggableId={project.id}
                          index={index}
                        >
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`rounded-lg border p-2.5 text-xs shadow-sm select-none transition-shadow ${
                                snapshot.isDragging
                                  ? 'shadow-lg border-blue-300 bg-blue-50 rotate-1'
                                  : overdue
                                  ? 'border-red-200 bg-red-50'
                                  : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow'
                              }`}
                            >
                              {/* Project name */}
                              <p className={`font-semibold leading-snug mb-1 ${overdue ? 'text-red-800' : 'text-gray-900'}`}>
                                {project.name}
                              </p>

                              {/* Client */}
                              <p className="text-gray-500 truncate">
                                {project.clients?.company_name || project.clients?.name || project.client_name}
                              </p>

                              {/* PM */}
                              {project.pm_name && (
                                <p className="text-gray-400 mt-1">PM: {project.pm_name}</p>
                              )}

                              {/* Footer: date + link */}
                              <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-gray-100">
                                {endDate ? (
                                  <span className={`${overdue ? 'text-red-600 font-medium' : 'text-gray-400'}`}>
                                    {overdue ? '⚠ ' : ''}{endDate}
                                  </span>
                                ) : (
                                  <span />
                                )}
                                <Link
                                  href={`/admin/projects/${project.id}`}
                                  className="text-blue-500 hover:text-blue-700"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  עריכה →
                                </Link>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      )
                    })}
                    {provided.placeholder}
                    {cards.length === 0 && !snapshot.isDraggingOver && (
                      <p className="text-xs text-gray-300 text-center py-4">ריק</p>
                    )}
                  </div>
                )}
              </Droppable>
            </div>
          )
        })}
      </div>
    </DragDropContext>
  )
}
