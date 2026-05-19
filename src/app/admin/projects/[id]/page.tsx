import { createAdminClient } from '@/lib/supabase/admin'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ProjectPageClient } from './ProjectPageClient'
import type {
  Project,
  ClientTask,
  Update,
  InternalNote,
  ChecklistItem,
  Training,
  WorkJournalEntry,
  ProjectLaunchApproval,
} from '@/types/database'
import { normalizeChecklistItems, mergeWithDefaults } from '@/lib/checklist-utils'
import { getGlobalChecklistTemplate } from '@/lib/checklist-global'
import { requireProjectAccess } from '@/lib/auth'
import { getAdminSession } from '@/lib/admin-session'

export default async function AdminProjectPage({
  params,
}: {
  params: { id: string }
}) {
  const session = await getAdminSession()
  if (!session) redirect('/login')

  const accessError = await requireProjectAccess(params.id)
  if (accessError) redirect('/admin/projects')

  const admin = createAdminClient()
  const globalChecklistTemplate = await getGlobalChecklistTemplate()

  const [
    { data: projectRaw },
    { data: tasksRaw },
    { data: updatesRaw },
    { data: notesRaw },
    { data: checklistRaw },
    { data: trainingsRaw },
    { data: journalRaw },
    { data: launchApprovalRaw },
    { data: workersRaw },
  ] = await Promise.all([
    admin.from('projects').select('*, clients(name, email, company_name)').eq('id', params.id).single(),
    admin
      .from('client_tasks')
      .select('*')
      .eq('project_id', params.id)
      .order('is_urgent', { ascending: false })
      .order('created_at', { ascending: true }),
    admin
      .from('updates')
      .select('*')
      .eq('project_id', params.id)
      .order('created_at', { ascending: false })
      .limit(20),
    admin
      .from('internal_notes')
      .select('*')
      .eq('project_id', params.id)
      .order('created_at', { ascending: false }),
    admin
      .from('launch_checklists')
      .select('*')
      .eq('project_id', params.id)
      .maybeSingle(),
    admin
      .from('trainings')
      .select('*')
      .eq('project_id', params.id)
      .order('created_at', { ascending: false }),
    admin
      .from('work_journal_entries')
      .select('*')
      .eq('project_id', params.id)
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false }),
    admin
      .from('project_launch_approvals')
      .select('*')
      .eq('project_id', params.id)
      .maybeSingle(),
    admin
      .from('workers')
      .select('id, name, role')
      .eq('is_active', true)
      .order('name'),
  ])

  type ProjectWithClient = Project & { clients: { name: string; email: string; company_name: string | null } | null }
  const project = projectRaw as ProjectWithClient | null
  const tasks = tasksRaw as ClientTask[] | null
  const updates = updatesRaw as Update[] | null
  const notes = notesRaw as InternalNote[] | null
  const trainings = trainingsRaw as Training[] | null
  const workJournalEntries = journalRaw as WorkJournalEntry[] | null
  const launchApproval = launchApprovalRaw as ProjectLaunchApproval | null
  const activeWorkers = (workersRaw ?? []) as Array<{ id: string; name: string; role: string | null }>
  const checklistItems = checklistRaw
    ? mergeWithDefaults(normalizeChecklistItems((checklistRaw as { items: ChecklistItem[] }).items), globalChecklistTemplate)
    : globalChecklistTemplate

  if (!project) notFound()

  const clientData = project.clients ?? null

  const pendingCount = tasks?.filter((t) => !t.is_completed).length ?? 0
  const completedCount = tasks?.filter((t) => t.is_completed).length ?? 0

  return (
    <div className="space-y-4">
      {/* Back + header */}
      <div>
        <Link
          href="/admin/projects"
          className="text-sm text-gray-500 hover:text-gray-700 mb-3 inline-block"
        >
          ← חזרה לפרויקטים
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
            {clientData && (
              <p className="text-sm text-gray-500 mt-0.5">
                לקוח: {clientData.name}
                {clientData.company_name ? ` — ${clientData.company_name}` : ''}
                <span className="mx-1.5 text-gray-300">·</span>
                <span className="text-gray-400">{clientData.email}</span>
              </p>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-500 shrink-0">
            <span>{pendingCount} משימות פתוחות</span>
            <span className="text-gray-300">·</span>
            <span>{updates?.length ?? 0} עדכונים</span>
          </div>
        </div>
      </div>

      <ProjectPageClient
        project={project}
        tasks={tasks ?? []}
        updates={updates ?? []}
        notes={notes ?? []}
        checklistItems={checklistItems}
        trainings={trainings ?? []}
        workJournalEntries={workJournalEntries ?? []}
        launchApproval={launchApproval}
        activeWorkers={activeWorkers}
        pendingCount={pendingCount}
        completedCount={completedCount}
      />
    </div>
  )
}
