import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TaskList } from './TaskList'

export default async function TasksPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: clientRow } = await supabase
    .from('clients')
    .select('id')
    .eq('auth_user_id', user.id)
    .single()
  const client = clientRow as { id: string } | null

  if (!client) {
    return (
      <div className="text-center py-20 text-gray-500">
        לא נמצא חשבון לקוח. פנה לצוות MATAT.
      </div>
    )
  }

  const { data: projectRow } = await supabase
    .from('projects')
    .select('id, name')
    .eq('client_id', client.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  const project = projectRow as { id: string; name: string } | null

  if (!project) {
    return (
      <div className="text-center py-20 text-gray-500">
        אין פרויקטים פעילים.
      </div>
    )
  }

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
