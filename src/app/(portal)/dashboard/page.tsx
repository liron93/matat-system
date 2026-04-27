import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import type { Client, Project, Update, ClientTask } from '@/types/database'

const STAGES = [
  { number: 1, icon: '📋', name: 'קליטת פרויקט' },
  { number: 2, icon: '🎨', name: 'עיצוב' },
  { number: 3, icon: '⚙️', name: 'התחלת פיתוח' },
  { number: 4, icon: '💻', name: 'פיתוח' },
  { number: 5, icon: '🧪', name: 'בדיקות QA' },
  { number: 6, icon: '🔍', name: 'בדיקת עיצוב' },
  { number: 7, icon: '✅', name: 'בדיקה סופית' },
  { number: 8, icon: '🚀', name: 'עלייה לאוויר' },
]

function formatDate(date: string | null): string {
  if (!date) return 'לא נקבע'
  return new Intl.DateTimeFormat('he-IL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(date))
}

function statusLabel(status: string) {
  switch (status) {
    case 'active':
      return { label: 'פעיל', className: 'bg-green-100 text-green-700' }
    case 'completed':
      return { label: 'הושלם', className: 'bg-blue-100 text-blue-700' }
    case 'on_hold':
      return { label: 'בהמתנה', className: 'bg-amber-100 text-amber-700' }
    default:
      return { label: status, className: 'bg-gray-100 text-gray-700' }
  }
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Get client record
  const { data: clientRow } = await supabase
    .from('clients')
    .select('*')
    .eq('auth_user_id', user.id)
    .single()
  const client = clientRow as Client | null

  if (!client) {
    return (
      <div className="text-center py-20 text-gray-500">
        לא נמצא חשבון לקוח עבור המשתמש הזה. פנה לצוות MATAT.
      </div>
    )
  }

  // Get first active project
  const { data: projectRow } = await supabase
    .from('projects')
    .select('*')
    .eq('client_id', client.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  const project = projectRow as Project | null

  if (!project) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500 text-lg">אין פרויקטים פעילים כרגע.</p>
        <p className="text-gray-400 text-sm mt-2">
          צרו קשר עם הצוות שלנו לפתיחת פרויקט חדש.
        </p>
      </div>
    )
  }

  // Parallel fetches: latest update + urgent tasks count
  const [{ data: latestUpdatesRaw }, { data: urgentTasksRaw }] = await Promise.all([
    supabase
      .from('updates')
      .select('*')
      .eq('project_id', project.id)
      .order('created_at', { ascending: false })
      .limit(1),
    supabase
      .from('client_tasks')
      .select('id', { count: 'exact' })
      .eq('project_id', project.id)
      .eq('is_completed', false)
      .eq('is_urgent', true),
  ])

  const latestUpdates = latestUpdatesRaw as Update[] | null
  const urgentTasks = urgentTasksRaw as ClientTask[] | null
  const latestUpdate = latestUpdates?.[0] ?? null
  const urgentCount = urgentTasks?.length ?? 0

  const currentStage = STAGES.find((s) => s.number === project.current_stage)
  const nextStage = STAGES.find((s) => s.number === project.current_stage + 1)
  const { label: statusText, className: statusClass } = statusLabel(project.status)

  return (
    <div className="space-y-6">
      {/* Urgent tasks banner */}
      {urgentCount > 0 && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-5 py-4 flex items-center justify-between">
          <div>
            <span className="font-semibold text-red-700">
              ⚠️ {urgentCount} משימה{urgentCount > 1 ? 'ות' : ''} דחופה{urgentCount > 1 ? 'ות' : ''} ממתינות לטיפולך
            </span>
            <p className="text-sm text-red-600 mt-0.5">
              השלמת המשימות תאפשר לצוות להמשיך בפרויקט
            </p>
          </div>
          <Link
            href="/tasks"
            className="shrink-0 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors"
          >
            לטיפול
          </Link>
        </div>
      )}

      {/* Project header */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
            <p className="text-gray-500 mt-0.5">{project.client_name}</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${statusClass}`}
          >
            {statusText}
          </span>
        </div>

        {/* Dates */}
        <div className="mt-4 flex gap-6 text-sm text-gray-500">
          <span>
            <span className="font-medium text-gray-700">התחלה: </span>
            {formatDate(project.start_date)}
          </span>
          <span>
            <span className="font-medium text-gray-700">צפי סיום: </span>
            {formatDate(project.estimated_end)}
          </span>
        </div>
      </div>

      {/* Stage timeline */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <h2 className="text-base font-semibold text-gray-900 mb-4">שלבי הפרויקט</h2>
        <div className="overflow-x-auto">
          <div className="flex items-start gap-1 min-w-max pb-1">
            {STAGES.map((stage, index) => {
              const isPast = stage.number < project.current_stage
              const isCurrent = stage.number === project.current_stage

              return (
                <div key={stage.number} className="flex items-start">
                  {/* Stage circle + label */}
                  <div className="flex flex-col items-center w-16 text-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition-all ${
                        isCurrent
                          ? 'bg-blue-600 ring-4 ring-blue-100 shadow-md'
                          : isPast
                          ? 'bg-blue-100'
                          : 'bg-gray-100'
                      }`}
                    >
                      {stage.icon}
                    </div>
                    <span
                      className={`mt-1.5 text-xs leading-tight ${
                        isCurrent
                          ? 'font-semibold text-blue-700'
                          : isPast
                          ? 'text-blue-500'
                          : 'text-gray-400'
                      }`}
                    >
                      {stage.name}
                    </span>
                  </div>

                  {/* Connector line */}
                  {index < STAGES.length - 1 && (
                    <div
                      className={`mt-5 h-0.5 w-4 ${
                        stage.number < project.current_stage
                          ? 'bg-blue-300'
                          : 'bg-gray-200'
                      }`}
                    />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Two-column section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Current stage info */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 mb-3">
            מה קורה עכשיו
          </h2>
          {currentStage && (
            <div className="flex items-center gap-3 mb-3">
              <span className="text-2xl">{currentStage.icon}</span>
              <div>
                <p className="font-medium text-gray-900">שלב {currentStage.number}: {currentStage.name}</p>
              </div>
            </div>
          )}
          {latestUpdate ? (
            <p className="text-sm text-gray-600 leading-relaxed">
              {latestUpdate.message}
            </p>
          ) : (
            <p className="text-sm text-gray-400">אין עדכונים עדיין</p>
          )}
          {latestUpdate && (
            <Link
              href="/updates"
              className="mt-3 inline-block text-sm text-blue-600 hover:underline"
            >
              כל העדכונים →
            </Link>
          )}
        </div>

        {/* Next stage */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 mb-3">
            השלב הבא
          </h2>
          {nextStage ? (
            <>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl opacity-60">{nextStage.icon}</span>
                <div>
                  <p className="font-medium text-gray-700">
                    שלב {nextStage.number}: {nextStage.name}
                  </p>
                </div>
              </div>
              <p className="text-sm text-gray-400">
                לאחר השלמת השלב הנוכחי נעדכן אותך
              </p>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-2xl">🎉</span>
              <p className="font-medium text-gray-700">הפרויקט הושלם!</p>
            </div>
          )}
        </div>
      </div>

      {/* Team members */}
      {(project.pm_name || project.designer_name) && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 mb-4">הצוות שלך</h2>
          <div className="flex flex-wrap gap-4">
            {project.pm_name && (
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold text-sm">
                  {project.pm_name.charAt(0)}
                </div>
                <div>
                  <p className="text-xs text-gray-400">מנהל פרויקט</p>
                  <p className="text-sm font-medium text-gray-900">{project.pm_name}</p>
                </div>
              </div>
            )}
            {project.designer_name && (
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-purple-100 flex items-center justify-center text-purple-700 font-semibold text-sm">
                  {project.designer_name.charAt(0)}
                </div>
                <div>
                  <p className="text-xs text-gray-400">מעצב/ת</p>
                  <p className="text-sm font-medium text-gray-900">{project.designer_name}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
