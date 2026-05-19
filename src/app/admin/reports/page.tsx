import { createAdminClient } from '@/lib/supabase/admin'
import { PROJECT_STAGES, getStageName } from '@/lib/project-stages'
import type { Project, ProjectStageHistory, ClientTask } from '@/types/database'
import { ReportsDragGrid } from './ReportsDragGrid'
import { requireRole } from '@/lib/require-role'
import { getProjectFilter } from '@/lib/admin-session'

function takeParam(value: string | string[] | undefined, fallback: string) {
  return Array.isArray(value) ? value[0] ?? fallback : value ?? fallback
}

function daysBetween(a: string, b: string) {
  return Math.floor((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000)
}

function avg(arr: number[]): number | null {
  if (!arr.length) return null
  return Math.round(arr.reduce((s, n) => s + n, 0) / arr.length)
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>
}) {
  const session = await requireRole(['team_lead', 'pm', 'super_admin'])
  const admin = createAdminClient()
  const roleFilter = getProjectFilter(session)
  const today = new Date()
  const defaultStart = new Date(today)
  defaultStart.setDate(defaultStart.getDate() - 30)

  const start = takeParam(searchParams?.start, defaultStart.toISOString().slice(0, 10))
  const end = takeParam(searchParams?.end, today.toISOString().slice(0, 10))
  const workerFilter = takeParam(searchParams?.worker, '')
  const todayStr = today.toISOString().slice(0, 10)

  function buildProjectsQuery() {
    const q = admin.from('projects').select('*').order('name')
    if (roleFilter.field === null) return q
    if (!roleFilter.names || roleFilter.names.length === 0) return null
    if (roleFilter.names.length === 1) return q.eq(roleFilter.field, roleFilter.names[0])
    return q.in(roleFilter.field, roleFilter.names)
  }

  const projectsQuery = buildProjectsQuery()

  const [projectsResult, { data: allHistoryRaw }, { data: pendingTasksRaw }, { data: workersRaw }] =
    await Promise.all([
      projectsQuery ? projectsQuery : Promise.resolve({ data: [] }),
      admin.from('project_stage_history').select('*').order('changed_at', { ascending: true }),
      admin
        .from('client_tasks')
        .select('id, project_id, title, is_urgent, created_at, due_date, client_can_complete')
        .eq('is_completed', false),
      admin.from('workers').select('name, is_active').order('name'),
    ])

  const projects = ((projectsResult as { data: Project[] | null }).data ?? []) as Project[]
  const allHistory = (allHistoryRaw ?? []) as ProjectStageHistory[]
  const pendingTasks = (pendingTasksRaw ?? []) as ClientTask[]
  const dbWorkers = (workersRaw ?? []) as Array<{ name: string; is_active: boolean }>

  const projectById = new Map(projects.map((p) => [p.id, p]))

  // ── Worker list for filter dropdown ──────────────────────────────────────────
  // Prefer workers table (active only) if populated; fall back to project assignments
  const activeWorkerNames = dbWorkers.filter((w) => w.is_active).map((w) => w.name)
  const workerNames = activeWorkerNames.length > 0
    ? activeWorkerNames
    : Array.from(
        new Set(
          projects
            .flatMap((p) => [p.pm_name, p.designer_name, p.developer_name])
            .filter(Boolean) as string[]
        )
      ).sort((a, b) => a.localeCompare(b, 'he'))

  // ── Block 1: Employee performance ────────────────────────────────────────────
  type EmpStats = { onTime: number; delayed: number; completionDays: number[] }
  const empStats = new Map<string, EmpStats>()

  const launchTransitions = allHistory.filter(
    (h) =>
      h.to_stage === 8 &&
      h.changed_at >= `${start}T00:00:00` &&
      h.changed_at <= `${end}T23:59:59`
  )

  for (const t of launchTransitions) {
    const project = projectById.get(t.project_id)
    if (!project) continue

    const launchDate = t.changed_at.slice(0, 10)
    const isOnTime = project.estimated_end ? launchDate <= project.estimated_end : null
    // Use build_start_date for actual work duration; fall back to start_date
    const refDate = project.build_start_date ?? project.start_date
    const completionDays = refDate ? daysBetween(refDate, launchDate) : null

    const emps = [project.pm_name, project.designer_name, project.developer_name].filter(
      (n): n is string => Boolean(n)
    )
    for (const name of emps) {
      if (workerFilter && name !== workerFilter) continue
      if (!empStats.has(name)) empStats.set(name, { onTime: 0, delayed: 0, completionDays: [] })
      const s = empStats.get(name)!
      if (isOnTime === true) s.onTime++
      else if (isOnTime === false) s.delayed++
      if (completionDays !== null && completionDays > 0 && completionDays < 730)
        s.completionDays.push(completionDays)
    }
  }

  const empRows = (workerFilter ? [workerFilter] : workerNames).map((name) => {
    const s = empStats.get(name) ?? { onTime: 0, delayed: 0, completionDays: [] }
    return { name, ...s, avgDays: avg(s.completionDays) }
  })

  // ── Block 2: Stage bottleneck analysis ────────────────────────────────────────
  const historyByProject = new Map<string, ProjectStageHistory[]>()
  for (const h of allHistory) {
    const bucket = historyByProject.get(h.project_id) ?? []
    bucket.push(h)
    historyByProject.set(h.project_id, bucket)
  }

  const stageDurations = new Map<number, number[]>()

  // Completed transitions: time between consecutive stage entries
  for (const transitions of Array.from(historyByProject.values())) {
    for (let i = 0; i < transitions.length - 1; i++) {
      const curr = transitions[i]
      const next = transitions[i + 1]
      const days = daysBetween(curr.changed_at, next.changed_at)
      if (days >= 0 && days < 365) {
        const bucket = stageDurations.get(curr.to_stage) ?? []
        bucket.push(days)
        stageDurations.set(curr.to_stage, bucket)
      }
    }
  }

  // Active projects: add "time in current stage so far" using last history entry
  for (const project of projects.filter((p) => p.status === 'active')) {
    const transitions = historyByProject.get(project.id)
    if (!transitions?.length) continue
    const last = transitions[transitions.length - 1]
    const daysInStage = daysBetween(last.changed_at, today.toISOString())
    if (daysInStage >= 0 && daysInStage < 365) {
      const bucket = stageDurations.get(project.current_stage) ?? []
      bucket.push(daysInStage)
      stageDurations.set(project.current_stage, bucket)
    }
  }

  const stageStats = PROJECT_STAGES.map((stage) => {
    const durations = stageDurations.get(stage.number) ?? []
    return { stage, avgDays: avg(durations), count: durations.length }
  })
  const maxAvg = Math.max(1, ...stageStats.map((s) => s.avgDays ?? 0))

  // ── Block 3: Slow clients ──────────────────────────────────────────────────
  const clientTasksByProject = new Map<string, ClientTask[]>()
  for (const t of pendingTasks) {
    if (!t.client_can_complete) continue
    const bucket = clientTasksByProject.get(t.project_id) ?? []
    bucket.push(t)
    clientTasksByProject.set(t.project_id, bucket)
  }

  type SlowClient = {
    project: Project
    pendingCount: number
    daysPending: number
    hasUrgent: boolean
    hasOverdue: boolean
  }
  const slowClients: SlowClient[] = []

  for (const project of projects.filter((p) => p.status === 'active')) {
    const tasks = clientTasksByProject.get(project.id) ?? []
    if (!tasks.length) continue
    if (workerFilter && project.pm_name !== workerFilter) continue

    const oldest = tasks.reduce((a, b) => (a.created_at < b.created_at ? a : b))
    const daysPending = Math.floor((Date.now() - new Date(oldest.created_at).getTime()) / 86_400_000)

    slowClients.push({
      project,
      pendingCount: tasks.length,
      daysPending,
      hasUrgent: tasks.some((t) => t.is_urgent),
      hasOverdue: tasks.some((t) => t.due_date && t.due_date < todayStr),
    })
  }
  slowClients.sort((a, b) => b.daysPending - a.daysPending)

  // ── Block 4: General summary ──────────────────────────────────────────────
  const launchedInPeriod = launchTransitions.length

  const delayedProjects = projects.filter(
    (p) => p.status === 'active' && p.estimated_end && p.estimated_end < todayStr
  )

  const delayedByStage = new Map<number, number>()
  for (const p of delayedProjects) {
    delayedByStage.set(p.current_stage, (delayedByStage.get(p.current_stage) ?? 0) + 1)
  }

  const onHoldCount = projects.filter((p) => p.status === 'on_hold').length
  const activeCount = projects.filter((p) => p.status === 'active').length

  const blockEmployees = (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">ביצועי עובדים</h2>
      <p className="mt-0.5 text-sm text-gray-500">
        פרויקטים שעלו לאוויר בתקופה — בזמן, מאוחר וממוצע ימי סיום.
      </p>
      {empRows.length === 0 ? (
        <p className="mt-4 text-sm text-gray-500">אין פרויקטים שעלו לאוויר בתקופה הנבחרת.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-3 py-3 text-right font-medium text-gray-600">עובד</th>
                <th className="px-3 py-3 text-right font-medium text-gray-600">הסתיימו בזמן</th>
                <th className="px-3 py-3 text-right font-medium text-gray-600">התעכבו</th>
                <th className="px-3 py-3 text-right font-medium text-gray-600">ממוצע ימי סיום</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {empRows.map((row) => (
                <tr key={row.name}>
                  <td className="px-3 py-3 font-medium text-gray-900">{row.name}</td>
                  <td className="px-3 py-3 text-green-700 font-medium">{row.onTime}</td>
                  <td className="px-3 py-3 text-red-600 font-medium">{row.delayed}</td>
                  <td className="px-3 py-3 text-gray-700">
                    {row.avgDays !== null ? `${row.avgDays} ימים` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )

  const blockStages = (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">ניתוח שלבים — צוואר הבקבוק</h2>
      <p className="mt-0.5 text-sm text-gray-500">
        ממוצע ימים שפרויקט נשאר בכל שלב (כל הזמנים).
      </p>
      <div className="mt-4 space-y-3">
        {stageStats.map(({ stage, avgDays, count }) => {
          const pct = avgDays !== null ? Math.round((avgDays / maxAvg) * 100) : 0
          const isBottleneck = avgDays !== null && avgDays === maxAvg && count > 0
          return (
            <div key={stage.number}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-gray-700">{stage.name}</span>
                <span className={`text-sm font-semibold ${isBottleneck ? 'text-red-600' : 'text-gray-700'}`}>
                  {avgDays !== null ? `${avgDays} ימים בממוצע` : 'אין נתונים'}
                  {isBottleneck && ' ⚠️'}
                  {count > 0 && (
                    <span className="mr-1 font-normal text-gray-400 text-xs">({count} פרויקטים)</span>
                  )}
                </span>
              </div>
              <div className="h-2 rounded-full bg-gray-100">
                <div
                  className={`h-2 rounded-full ${isBottleneck ? 'bg-red-400' : 'bg-blue-400'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )

  const blockClients = (
    <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">עיכוב בצד הלקוח</h2>
      <p className="mt-0.5 text-sm text-gray-500">
        פרויקטים פעילים שיש בהם משימות שהוגדרו כ״הלקוח מבצע״ — והלקוח עדיין לא השלים אותן.
        הפרויקט תקוע כי מחכים ללקוח.
      </p>
      {slowClients.length === 0 ? (
        <p className="mt-4 text-sm text-gray-500">אין פרויקטים שממתינים ללקוח כרגע.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-amber-50">
              <tr>
                <th className="px-3 py-3 text-right font-medium text-gray-700">פרויקט</th>
                <th className="px-3 py-3 text-right font-medium text-gray-700">לקוח</th>
                <th className="px-3 py-3 text-right font-medium text-gray-700">מנהל פרויקט</th>
                <th className="px-3 py-3 text-right font-medium text-gray-700">משימות ממתינות</th>
                <th className="px-3 py-3 text-right font-medium text-gray-700">ממתין מאז (ימים)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {slowClients.map(({ project, pendingCount, daysPending, hasUrgent, hasOverdue }) => (
                <tr key={project.id}>
                  <td className="px-3 py-3 font-medium">
                    <a href={`/admin/projects/${project.id}`} className="text-blue-600 hover:underline">
                      {project.name}
                    </a>
                  </td>
                  <td className="px-3 py-3 text-gray-700">{project.client_name}</td>
                  <td className="px-3 py-3 text-gray-700">
                    {project.pm_name ?? <span className="text-gray-400">— לא משויך</span>}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                      hasUrgent ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-amber-50 text-amber-700'
                    }`}>
                      {pendingCount} משימות
                      {hasUrgent && ' 🔴'}
                      {hasOverdue && !hasUrgent && ' ⚠️'}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-semibold text-amber-700">{daysPending} ימים</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )

  const blockSummary = (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">סיכום כללי</h2>
      <p className="mt-0.5 text-sm text-gray-500">מצב הפרויקטים כרגע + עלו לאוויר בתקופה הנבחרת.</p>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'עלו לאוויר בתקופה', value: launchedInPeriod, color: 'text-green-700' },
          { label: 'פרויקטים פעילים', value: activeCount, color: 'text-blue-700' },
          { label: 'מתעכבים (עבר צפי)', value: delayedProjects.length, color: 'text-red-600' },
          { label: 'בהמתנה', value: onHoldCount, color: 'text-amber-600' },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-xl border border-gray-100 bg-gray-50 p-4 text-center">
            <p className={`text-3xl font-bold ${color}`}>{value}</p>
            <p className="mt-1 text-xs text-gray-500">{label}</p>
          </div>
        ))}
      </div>
      {delayedProjects.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">פרויקטים מתעכבים — פירוט</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">פרויקט</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">שלב נוכחי</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">מנהל פרויקט</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">צפי סיום</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">עיכוב (ימים)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {delayedProjects
                  .sort((a, b) => (a.estimated_end ?? '').localeCompare(b.estimated_end ?? ''))
                  .map((p) => {
                    const overdueDays = p.estimated_end ? daysBetween(p.estimated_end, todayStr) : null
                    return (
                      <tr key={p.id}>
                        <td className="px-3 py-2 font-medium">
                          <a href={`/admin/projects/${p.id}`} className="text-blue-600 hover:underline">
                            {p.name}
                          </a>
                        </td>
                        <td className="px-3 py-2 text-gray-600">{getStageName(p.current_stage)}</td>
                        <td className="px-3 py-2 text-gray-600">
                          {p.pm_name ?? <span className="text-gray-400">— לא משויך</span>}
                        </td>
                        <td className="px-3 py-2 text-gray-600">{p.estimated_end ?? '—'}</td>
                        <td className="px-3 py-2 font-semibold text-red-600">
                          {overdueDays !== null ? `${overdueDays}+` : '—'}
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">דוחות וניתוח</h1>
        <p className="mt-1 text-sm text-gray-500">ניתוח ביצועים, עיכובים וצווארי בקבוק. גרור בלוקים לשינוי סדר.</p>
      </div>

      {/* Filters */}
      <form className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">מתאריך</label>
            <input name="start" type="date" defaultValue={start} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">עד תאריך</label>
            <input name="end" type="date" defaultValue={end} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">עובד</label>
            <select name="worker" defaultValue={workerFilter} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
              <option value="">כל העובדים</option>
              {workerNames.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 flex gap-3">
          <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">סנן</button>
          <a href="/admin/reports" className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">איפוס</a>
        </div>
      </form>

      <ReportsDragGrid
        blocks={[
          { id: 'employees', node: blockEmployees },
          { id: 'stages',    node: blockStages },
          { id: 'clients',   node: blockClients },
          { id: 'summary',   node: blockSummary },
        ]}
      />
    </div>
  )
}
