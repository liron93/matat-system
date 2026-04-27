import { createAdminClient } from '@/lib/supabase/admin'
import { ProjectsClient } from './ProjectsClient'

export default async function AdminProjectsPage() {
  const admin = createAdminClient()

  const [{ data: projects }, { data: clients }, { data: trainingsRaw }, { data: workersRaw }] = await Promise.all([
    admin
      .from('projects')
      .select('*, clients(name, company_name)')
      .order('updated_at', { ascending: false }),
    admin.from('clients').select('*').order('name'),
    admin.from('trainings').select('project_id'),
    admin.from('workers').select('id, name, role').eq('is_active', true).order('name'),
  ])

  // Build a set of project IDs that have at least one training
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
            {projects?.length ?? 0} פרויקטים במערכת
          </p>
        </div>
      </div>

      <ProjectsClient
        projects={(projects as Parameters<typeof ProjectsClient>[0]['projects']) ?? []}
        clients={clients ?? []}
        projectsWithTraining={projectsWithTraining}
        activeWorkers={activeWorkers}
      />
    </div>
  )
}
