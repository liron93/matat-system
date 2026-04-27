'use client'

import { useState } from 'react'
import { ProjectEditForm } from './ProjectEditForm'
import { AddTaskForm } from './AddTaskForm'
import { AddUpdateForm } from './AddUpdateForm'
import { AddNoteForm } from './AddNoteForm'
import { LaunchChecklist } from './LaunchChecklist'
import { AddTrainingForm } from './AddTrainingForm'
import { WorkJournalSection } from './WorkJournalSection'
import type {
  Project,
  ClientTask,
  Update,
  InternalNote,
  ChecklistItem,
  Training,
  WorkJournalEntry,
  ProjectLaunchApproval,
} from '@/types/database'

type SectionId = 'details' | 'journal' | 'tasks' | 'updates' | 'checklist' | 'trainings' | 'notes'

const SECTIONS: { id: SectionId; label: string; badge?: string; badgeColor?: string }[] = [
  { id: 'details', label: 'פרטי הפרויקט' },
  { id: 'journal', label: 'יומן עבודה ודוח שבועי', badge: 'פנימי + מייל ללקוח', badgeColor: 'bg-sky-100 text-sky-700' },
  { id: 'tasks', label: 'משימות לקוח' },
  { id: 'updates', label: 'יומן עדכונים' },
  { id: 'checklist', label: 'צ׳קליסט עלייה לאוויר', badge: '🚀 לפני לייב', badgeColor: 'bg-green-100 text-green-700' },
  { id: 'trainings', label: 'הדרכות', badge: 'גלוי ללקוח', badgeColor: 'bg-blue-100 text-blue-700' },
  { id: 'notes', label: 'הערות פנימיות', badge: 'לצוות בלבד · לא גלוי ללקוח', badgeColor: 'bg-amber-100 text-amber-700' },
]

export function ProjectPageClient({
  project,
  tasks,
  updates,
  notes,
  checklistItems,
  trainings,
  workJournalEntries,
  launchApproval,
  activeWorkers,
  pendingCount,
  completedCount,
}: {
  project: Project
  tasks: ClientTask[]
  updates: Update[]
  notes: InternalNote[]
  checklistItems: ChecklistItem[]
  trainings: Training[]
  workJournalEntries: WorkJournalEntry[]
  launchApproval: ProjectLaunchApproval | null
  activeWorkers: Array<{ id: string; name: string; role: string | null }>
  pendingCount: number
  completedCount: number
}) {
  const [openSection, setOpenSection] = useState<SectionId>('details')

  function toggle(id: SectionId) {
    setOpenSection((prev) => (prev === id ? id : id))
  }

  const borderColor: Record<SectionId, string> = {
    details: 'border-gray-200',
    journal: 'border-sky-200',
    tasks: 'border-gray-200',
    updates: 'border-gray-200',
    checklist: 'border-green-200',
    trainings: 'border-blue-200',
    notes: 'border-amber-200',
  }

  return (
    <div className="space-y-3">
      {SECTIONS.map((section) => {
        const isOpen = openSection === section.id
        return (
          <div
            key={section.id}
            className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all ${borderColor[section.id]}`}
          >
            {/* Header — always visible, click to toggle */}
            <button
              type="button"
              onClick={() => toggle(section.id)}
              className="w-full flex items-center justify-between px-6 py-4 text-right hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-gray-900">{section.label}</h2>
                {section.badge && (
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${section.badgeColor}`}>
                    {section.badge}
                  </span>
                )}
                {section.id === 'tasks' && (
                  <span className="text-xs text-gray-400">
                    {pendingCount} פתוח · {completedCount} הושלמו
                  </span>
                )}
                {section.id === 'updates' && (
                  <span className="text-xs text-gray-400">{updates.length} עדכונים</span>
                )}
              </div>
              <span className={`text-gray-400 text-sm transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
                ▼
              </span>
            </button>

            {/* Content — only rendered when open */}
            {isOpen && (
              <div className="px-6 pb-6 border-t border-gray-100">
                <div className="pt-5">
                  {section.id === 'details' && <ProjectEditForm project={project} activeWorkers={activeWorkers} />}
                  {section.id === 'journal' && (
                    <WorkJournalSection
                      project={project}
                      entries={workJournalEntries}
                      launchApproval={launchApproval}
                      activeWorkers={activeWorkers}
                    />
                  )}
                  {section.id === 'tasks' && <AddTaskForm projectId={project.id} tasks={tasks} />}
                  {section.id === 'updates' && <AddUpdateForm projectId={project.id} updates={updates} />}
                  {section.id === 'checklist' && <LaunchChecklist projectId={project.id} initialItems={checklistItems} />}
                  {section.id === 'trainings' && <AddTrainingForm projectId={project.id} trainings={trainings} />}
                  {section.id === 'notes' && <AddNoteForm projectId={project.id} notes={notes} />}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
