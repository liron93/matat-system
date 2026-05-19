import { createAdminClient } from '@/lib/supabase/admin'
import { KanbanBoard } from './KanbanBoard'
import { requireRole } from '@/lib/require-role'
import type { Project } from '@/types/database'

export default async function KanbanPage() {
  await requireRole(['pm', 'super_admin'])
  const admin = createAdminClient()

  const { data: projectsRaw } = await admin
    .from('projects')
    .select('*, clients(name, company_name)')
    .neq('status', 'completed')
    .order('created_at', { ascending: true })

  type ProjectWithClient = Project & {
    clients: { name: string; company_name: string | null } | null
  }

  const projects = (projectsRaw ?? []) as ProjectWithClient[]

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">לוח קנבאן</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {projects.length} פרויקטים פעילים · גרור כרטיס לשינוי שלב
          </p>
        </div>
      </div>
      <KanbanBoard initialProjects={projects} />
    </div>
  )
}
