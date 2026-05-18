'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { NewProjectForm } from './NewProjectForm'
import type { Client, Project } from '@/types/database'

const STAGES: Record<number, { name: string; color: string }> = {
  1: { name: 'קליטת פרויקט', color: 'bg-gray-100 text-gray-700' },
  2: { name: 'עיצוב', color: 'bg-purple-100 text-purple-700' },
  3: { name: 'התחלת פיתוח', color: 'bg-indigo-100 text-indigo-700' },
  4: { name: 'פיתוח', color: 'bg-blue-100 text-blue-700' },
  5: { name: 'בדיקות QA', color: 'bg-cyan-100 text-cyan-700' },
  6: { name: 'בדיקת עיצוב', color: 'bg-teal-100 text-teal-700' },
  7: { name: 'בדיקה סופית', color: 'bg-yellow-100 text-yellow-700' },
  8: { name: 'עלייה לאוויר', color: 'bg-green-100 text-green-700' },
}

function formatDate(date: string | null): string {
  if (!date) return '—'
  return new Intl.DateTimeFormat('he-IL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date))
}

function isOverdue(project: ProjectWithClient): boolean {
  if (!project.estimated_end || project.status === 'completed') return false
  return new Date(project.estimated_end) < new Date()
}

type ProjectWithClient = Project & { clients: { name: string; company_name: string | null } | null }

function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
}: {
  label: string
  options: string[]
  selected: Set<string>
  onChange: (next: Set<string>) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  function toggle(name: string) {
    const next = new Set(selected)
    if (next.has(name)) next.delete(name)
    else next.add(name)
    onChange(next)
  }

  const count = selected.size

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-colors whitespace-nowrap ${
          count > 0
            ? 'border-blue-400 bg-blue-50 text-blue-700 font-medium'
            : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
        }`}
      >
        {label}
        {count > 0 && (
          <span className="rounded-full bg-blue-600 text-white text-xs w-4 h-4 flex items-center justify-center leading-none">
            {count}
          </span>
        )}
        <span className="text-gray-400 text-xs">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="absolute top-full mt-1 right-0 z-20 min-w-[160px] rounded-xl border border-gray-200 bg-white shadow-lg py-1">
          {options.length === 0 && (
            <p className="px-3 py-2 text-sm text-gray-400">אין אפשרויות</p>
          )}
          {options.map((name) => (
            <label
              key={name}
              className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selected.has(name)}
                onChange={() => toggle(name)}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              {name}
            </label>
          ))}
          {count > 0 && (
            <>
              <div className="border-t border-gray-100 my-1" />
              <button
                type="button"
                onClick={() => onChange(new Set())}
                className="w-full text-right px-3 py-1.5 text-xs text-gray-400 hover:text-gray-600"
              >
                נקה סינון
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function ProjectsClient({
  projects,
  clients,
  projectsWithTraining,
  activeWorkers = [],
}: {
  projects: ProjectWithClient[]
  clients: Client[]
  projectsWithTraining: Set<string>
  activeWorkers?: Array<{ id: string; name: string; role: string | null }>
}) {
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [pmFilter, setPmFilter] = useState<Set<string>>(new Set())
  const [designerFilter, setDesignerFilter] = useState<Set<string>>(new Set())
  const [developerFilter, setDeveloperFilter] = useState<Set<string>>(new Set())
  const [showNewProject, setShowNewProject] = useState(false)

  const pmOptions = useMemo(() => {
    const set = new Set<string>()
    activeWorkers.filter((w) => !w.role || w.role === 'pm').forEach((w) => set.add(w.name))
    projects.forEach((p) => { if (p.pm_name) set.add(p.pm_name) })
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'he'))
  }, [activeWorkers, projects])

  const designerOptions = useMemo(() => {
    const set = new Set<string>()
    activeWorkers.filter((w) => !w.role || w.role === 'designer').forEach((w) => set.add(w.name))
    projects.forEach((p) => { if (p.designer_name) set.add(p.designer_name) })
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'he'))
  }, [activeWorkers, projects])

  const developerOptions = useMemo(() => {
    const set = new Set<string>()
    activeWorkers.filter((w) => !w.role || w.role === 'developer').forEach((w) => set.add(w.name))
    projects.forEach((p) => { if (p.developer_name) set.add(p.developer_name) })
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'he'))
  }, [activeWorkers, projects])

  const hasWorkerFilters = pmFilter.size > 0 || designerFilter.size > 0 || developerFilter.size > 0

  const filtered = projects.filter((p) => {
    const matchSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.client_name.toLowerCase().includes(search.toLowerCase()) ||
      (p.clients?.name ?? '').toLowerCase().includes(search.toLowerCase())
    const matchStage = !stageFilter || p.current_stage === parseInt(stageFilter)
    const matchStatus = !statusFilter || p.status === statusFilter
    const matchPm = pmFilter.size === 0 || (p.pm_name != null && pmFilter.has(p.pm_name))
    const matchDesigner = designerFilter.size === 0 || (p.designer_name != null && designerFilter.has(p.designer_name))
    const matchDeveloper = developerFilter.size === 0 || (p.developer_name != null && developerFilter.has(p.developer_name))
    return matchSearch && matchStage && matchStatus && matchPm && matchDesigner && matchDeveloper
  })

  return (
    <>
      {/* Toolbar */}
      <div className="space-y-3 mb-6">
        {/* Row 1: search + stage + status + new button */}
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="search"
            placeholder="חיפוש לפי שם פרויקט או לקוח..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">כל השלבים</option>
            {Object.entries(STAGES).map(([num, { name }]) => (
              <option key={num} value={num}>
                {num}. {name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">כל הסטטוסים</option>
            <option value="active">פעיל</option>
            <option value="completed">הושלם</option>
            <option value="on_hold">בהמתנה</option>
          </select>
          <button
            onClick={() => setShowNewProject(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            + פרויקט חדש
          </button>
        </div>

        {/* Row 2: worker filters */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-400 font-medium">סינון לפי:</span>
          <MultiSelectDropdown
            label="מנהל פרויקט"
            options={pmOptions}
            selected={pmFilter}
            onChange={setPmFilter}
          />
          <MultiSelectDropdown
            label="מעצבת"
            options={designerOptions}
            selected={designerFilter}
            onChange={setDesignerFilter}
          />
          <MultiSelectDropdown
            label="מתכנת"
            options={developerOptions}
            selected={developerFilter}
            onChange={setDeveloperFilter}
          />
          {hasWorkerFilters && (
            <button
              type="button"
              onClick={() => {
                setPmFilter(new Set())
                setDesignerFilter(new Set())
                setDeveloperFilter(new Set())
              }}
              className="text-xs text-gray-400 hover:text-gray-600 underline"
            >
              נקה הכל
            </button>
          )}
        </div>
      </div>

      {/* Results count when filtering */}
      {(search || stageFilter || statusFilter || hasWorkerFilters) && (
        <p className="text-sm text-gray-500 mb-3">
          מציג {filtered.length} מתוך {projects.length} פרויקטים
        </p>
      )}

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">לא נמצאו פרויקטים</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-right px-4 py-3 font-medium text-gray-600">פרויקט</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">לקוח</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">שלב</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">התחלה</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">צפי סיום</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">PM</th>
                <th className="text-center px-4 py-3 font-medium text-gray-600">הדרכה</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((project) => {
                const stage = STAGES[project.current_stage]
                const overdue = isOverdue(project)

                return (
                  <tr
                    key={project.id}
                    className={`transition-colors ${
                      overdue
                        ? 'bg-red-50 hover:bg-red-100'
                        : 'hover:bg-gray-50'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <span className={`font-medium ${overdue ? 'text-red-900' : 'text-gray-900'}`}>
                        {project.name}
                      </span>
                      {overdue && (
                        <span className="mr-2 text-xs text-red-600 font-medium">⚠ באיחור</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {project.clients?.name ?? project.client_name}
                      {project.clients?.company_name && (
                        <span className="block text-xs text-gray-400">
                          {project.clients.company_name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {stage && (
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${stage.color}`}>
                          {project.current_stage}. {stage.name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {formatDate(project.start_date)}
                    </td>
                    <td className={`px-4 py-3 text-xs font-medium ${overdue ? 'text-red-700' : 'text-gray-500'}`}>
                      {formatDate(project.estimated_end)}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {project.pm_name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-center text-base">
                      {projectsWithTraining.has(project.id) ? '✅' : '❌'}
                    </td>
                    <td className="px-4 py-3 text-left">
                      <Link
                        href={`/admin/projects/${project.id}`}
                        className="text-blue-600 hover:text-blue-800 font-medium"
                      >
                        עריכה
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showNewProject && (
        <NewProjectForm
          clients={clients}
          activeWorkers={activeWorkers}
          onClose={() => setShowNewProject(false)}
        />
      )}
    </>
  )
}
