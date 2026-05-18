import { redirect } from 'next/navigation'
import type { Training } from '@/types/database'
import { getAuthUser, getPortalClient, getPortalProject } from '@/lib/queries/portal'
import { createClient } from '@/lib/supabase/server'

function typeLabel(type: string) {
  if (type === 'file') return '📁 קובץ'
  return '🎬 סרטון / קישור'
}

export default async function TrainingsPage() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const client = await getPortalClient()
  if (!client) {
    return (
      <div className="text-center py-20 text-gray-500">
        לא נמצא חשבון לקוח. פנה לצוות MATAT.
      </div>
    )
  }

  const project = await getPortalProject(client.id)
  if (!project) {
    return (
      <div className="text-center py-20 text-gray-500">אין פרויקטים פעילים.</div>
    )
  }

  const supabase = await createClient()
  const { data: trainingsRaw } = await supabase
    .from('trainings')
    .select('id, title, type, url, notes, created_at, project_id')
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
