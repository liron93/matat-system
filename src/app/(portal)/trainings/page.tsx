import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { Client, Project, Training } from '@/types/database'

function typeLabel(type: string) {
  if (type === 'file') return '📁 קובץ'
  return '🎬 סרטון / קישור'
}

export default async function TrainingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: clientRaw } = await supabase
    .from('clients')
    .select('*')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  const client = clientRaw as Client | null

  if (!client) {
    return (
      <div className="text-center py-20 text-gray-500">
        לא נמצא חשבון לקוח. פנה לצוות MATAT.
      </div>
    )
  }

  const { data: projectRaw } = await supabase
    .from('projects')
    .select('*')
    .eq('client_id', client.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const project = projectRaw as Project | null

  if (!project) {
    return (
      <div className="text-center py-20 text-gray-500">אין פרויקטים פעילים.</div>
    )
  }

  const { data: trainingsRaw } = await supabase
    .from('trainings')
    .select('*')
    .eq('project_id', project.id)
    .order('created_at', { ascending: false })
  const trainings = trainingsRaw as Training[] | null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">הדרכות</h1>
        <p className="text-sm text-gray-500 mt-0.5">{project.name}</p>
      </div>

      {!trainings || trainings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center shadow-sm">
          <p className="text-gray-400 text-lg">טרם נקבעו הדרכות</p>
          <p className="text-gray-300 text-sm mt-1">
            כשיהיו הדרכות עבורך, הן יופיעו כאן עם קישורים לצפייה
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {trainings.map((training) => (
            <div
              key={training.id}
              className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm flex items-start justify-between gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs text-gray-400">{typeLabel(training.type)}</span>
                </div>
                <p className="font-semibold text-gray-900 text-base">{training.title}</p>
                {training.notes && (
                  <p className="text-sm text-gray-500 mt-1 leading-relaxed">{training.notes}</p>
                )}
              </div>
              <a
                href={training.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                פתח ←
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
