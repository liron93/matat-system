import { createAdminClient } from '@/lib/supabase/admin'
import { ProjectsClient } from './ProjectsClient'
import { getAdminSession, getProjectFilter } from '@/lib/admin-session'
import { redirect } from 'next/navigation'

export default async function AdminProjectsPage() {
  const session = await getAdminSession()
  if (!session) redirect('/login')

  const admin = createAdminClient()
  const filter = getProjectFilter(session)

  async function fetchProjects() {
    const base = admin
      .from('projects')
      .select('*, clients(name, company_name)')
      .order('updated_at', { ascending: false })

    if (filter.field === null) return base
    if (!filter.names || filter.names.length === 0) return null
    if (filter.names.length === 1) return base.eq(filter.field, filter.names[0])
    return base.in(filter.field, filter.names)
  }

  const [projectsQuery, { data: clients }, { data: trainingsRaw }, { data: workersRaw }] = await Promise.all([
    fetchProjects(),
    admin.from('clients').select('*').order('name'),
    admin.from('trainings').select('project_id'),
    admin.from('workers').select('id, name, role').eq('is_active', true).order('name'),
  ])

  const { data: projectsRaw } = projectsQuery
    ? await projectsQuery
    : { data: [] }

  const projectsWithTraining = new Set(
    (trainingsRaw as { project_id: string }[] | null ?? []).map((t) => t.project_id)
  )

  const activeWorkers = (workersRaw ?? []) as Array<{ id: string; name: string; role: string | null }>

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">פרויקטים</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {projectsRaw?.length ?? 0} פרויקטים
          </p>
        </div>
      </div>

      <ProjectsClient
        projects={(projectsRaw as Parameters<typeof ProjectsClient>[0]['projects']) ?? []}
        clients={clients ?? []}
        projectsWithTraining={projectsWithTraining}
        activeWorkers={activeWorkers}
      />
    </div>
  )
}
