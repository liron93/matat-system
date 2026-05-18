import { redirect } from 'next/navigation'
import { TaskList } from './TaskList'
import { getAuthUser, getPortalClient, getPortalProject } from '@/lib/queries/portal'
import { createClient } from '@/lib/supabase/server'

export default async function TasksPage() {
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
      <div className="text-center py-20 text-gray-500">
        אין פרויקטים פעילים.
      </div>
    )
  }

  const supabase = await createClient()
  const { data: tasks } = await supabase
    .from('client_tasks')
    .select('id, title, is_completed, completed_by, is_urgent, due_date, client_note, client_can_complete')
    .eq('project_id', project.id)
    .order('is_urgent', { ascending: false })
    .order('due_date', { ascending: true })
    .order('created_at', { ascending: true })

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">המשימות שלך</h1>
        <p className="text-sm text-gray-500 mt-1">
          פרויקט: {project.name}
        </p>
      </div>
      <TaskList tasks={(tasks ?? [])} projectId={project.id} />
    </div>
  )
}
