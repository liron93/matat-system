import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { Client, Project, Update } from '@/types/database'

const TYPE_CONFIG: Record<
  Update['type'],
  { label: string; className: string; dot: string }
> = {
  status: {
    label: 'סטטוס',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
  },
  milestone: {
    label: 'אבן דרך',
    className: 'bg-green-50 text-green-700 border-green-200',
    dot: 'bg-green-500',
  },
  action: {
    label: 'פעולה נדרשת',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  reminder: {
    label: 'תזכורת',
    className: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-400',
  },
}

function formatDateTime(date: string): string {
  return new Intl.DateTimeFormat('he-IL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

export default async function UpdatesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: clientRow } = await supabase
    .from('clients')
    .select('*')
    .eq('auth_user_id', user.id)
    .single()
  const client = clientRow as Client | null

  if (!client) {
    return (
      <div className="text-center py-20 text-gray-500">
        לא נמצא חשבון לקוח. פנה לצוות MATAT.
      </div>
    )
  }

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
      <div className="text-center py-20 text-gray-500">
        אין פרויקטים פעילים.
      </div>
    )
  }

  const { data: updatesRaw } = await supabase
    .from('updates')
    .select('*')
    .eq('project_id', project.id)
    .order('created_at', { ascending: false })
  const updates = updatesRaw as Update[] | null

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">יומן עדכונים</h1>
        <p className="text-sm text-gray-500 mt-1">פרויקט: {project.name}</p>
      </div>

      {!updates || updates.length === 0 ? (
        <div className="text-center py-16">
          <span className="text-4xl">📋</span>
          <p className="mt-3 text-gray-600 font-medium">אין עדכונים עדיין</p>
          <p className="text-sm text-gray-400 mt-1">
            עדכוני הפרויקט יופיעו כאן
          </p>
        </div>
      ) : (
        <div className="relative">
          {/* Vertical timeline line */}
          <div className="absolute right-[1.1rem] top-0 bottom-0 w-px bg-gray-200" />

          <div className="space-y-4">
            {updates.map((update) => {
              const config = TYPE_CONFIG[update.type]
              return (
                <div key={update.id} className="flex gap-4 relative">
                  {/* Timeline dot */}
                  <div className="shrink-0 mt-4">
                    <div
                      className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm ${config.dot}`}
                    />
                  </div>

                  {/* Card */}
                  <div className="flex-1 bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${config.className}`}
                      >
                        {config.label}
                      </span>
                      <time className="text-xs text-gray-400 shrink-0">
                        {formatDateTime(update.created_at)}
                      </time>
                    </div>
                    <p className="text-sm text-gray-700 leading-relaxed">
                      {update.message}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
