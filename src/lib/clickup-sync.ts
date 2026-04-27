import { createAdminClient } from '@/lib/supabase/admin'
import { recordProjectStageTransition, sendProjectStageNotification } from '@/lib/project-workflows'

type ProjectSyncRow = {
  id: string
  name: string
  client_id: string
  current_stage: number
  progress_percent: number
  pm_name: string | null
  designer_name: string | null
  developer_name: string | null
  estimated_end: string | null
  clickup_task_id: string | null
}

type ClickUpTask = {
  id: string
  status?: { status?: string | null } | null
  date_updated?: string | null
}

type SyncResult = {
  checked: number
  changed: number
  skipped: number
  errors: Array<{ projectId: string; message: string }>
}

const STATUS_STAGE_MAP: Record<string, number> = {
  // Stage 1 — קליטת פרויקט
  new: 1,
  open: 1,
  intake: 1,
  onboarding: 1,
  קליטה: 1,
  'קליטת פרויקט': 1,
  // Stage 2 — עיצוב
  design: 2,
  'in design': 2,
  עיצוב: 2,
  // Stage 3 — התחלת פיתוח
  'development kickoff': 3,
  'dev start': 3,
  'התחלת פיתוח': 3,
  // Stage 4 — פיתוח
  'in progress': 4,
  development: 4,
  'in development': 4,
  dev: 4,
  פיתוח: 4,
  // Stage 5 — בדיקות QA
  'in qa': 5,
  qa: 5,
  testing: 5,
  'quality assurance': 5,
  'בדיקות qa': 5,
  בדיקות: 5,
  // Stage 6 — בדיקת עיצוב
  'design review': 6,
  'in design review': 6,
  'בדיקת עיצוב': 6,
  'בדיקות עיצוב': 6,
  // Stage 7 — בדיקה סופית
  'final review': 7,
  'final approval': 7,
  'בדיקה סופית': 7,
  // Stage 8 — עלייה לאוויר
  'ready for launch': 8,
  done: 8,
  complete: 8,
  live: 8,
  launched: 8,
  production: 8,
  'עלייה לאוויר': 8,
}

function normalizeStatus(status: string) {
  return status.trim().toLowerCase()
}

function mapStatusToStage(status: string | null | undefined): number | null {
  if (!status?.trim()) return null
  return STATUS_STAGE_MAP[normalizeStatus(status)] ?? null
}

async function getClickUpApiToken(): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const { data } = await admin
    .from('app_settings')
    .select('value')
    .eq('key', 'clickup_api_token')
    .maybeSingle()

  const fromSettings = (data?.value as string | undefined)?.trim()
  return fromSettings || (process.env.CLICKUP_API_TOKEN ?? '').trim()
}

async function clickupFetch<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`https://api.clickup.com/api/v2${path}`, {
    headers: {
      Authorization: token,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  })
  if (!response.ok) {
    const details = await response.text()
    throw new Error(`ClickUp ${response.status}: ${details}`)
  }
  return (await response.json()) as T
}

async function fetchTaskStatus(token: string, taskId: string): Promise<string | null> {
  const task = await clickupFetch<ClickUpTask>(`/task/${taskId}`, token)
  return task.status?.status ?? null
}


/**
 * Process a single task status change (called from webhook).
 * Returns the updated stage or null if no change was needed.
 */
export async function processTaskStatusChange(
  taskId: string,
  newStatus: string
): Promise<{ stage: number; projectId: string } | { skipped: true } | { error: string }> {
  const targetStage = mapStatusToStage(newStatus)
  if (!targetStage) return { skipped: true }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const { data: projectRaw } = await admin
    .from('projects')
    .select('id, name, client_id, current_stage, progress_percent, pm_name, designer_name, developer_name, estimated_end')
    .eq('clickup_task_id', taskId)
    .maybeSingle()

  const project = projectRaw as ProjectSyncRow | null
  if (!project) return { error: `לא נמצא פרויקט עם clickup_task_id=${taskId}` }
  if (project.current_stage === targetStage) return { skipped: true }

  const progressPercent = Math.round((targetStage / 8) * 100)
  const { error: updateError } = await admin
    .from('projects')
    .update({ current_stage: targetStage, progress_percent: progressPercent })
    .eq('id', project.id)

  if (updateError) return { error: updateError.message }

  await admin.from('updates').insert({
    project_id: project.id,
    type: 'status',
    message: `ClickUp: סטטוס "${newStatus}" עדכן לשלב ${targetStage}`,
  })

  await recordProjectStageTransition(project, project.current_stage, targetStage)
  await sendProjectStageNotification(project, targetStage)

  return { stage: targetStage, projectId: project.id }
}

export async function runClickUpPullSync(): Promise<SyncResult> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const token = await getClickUpApiToken()
  if (!token) {
    throw new Error('ClickUp API Token חסר. יש להגדיר clickup_api_token בהגדרות המערכת.')
  }

  const { data: projectsRaw } = await admin
    .from('projects')
    .select('id, name, client_id, current_stage, progress_percent, pm_name, designer_name, developer_name, estimated_end, clickup_task_id')
    .not('clickup_task_id', 'is', null)

  const projects = (projectsRaw ?? []) as ProjectSyncRow[]
  const result: SyncResult = { checked: 0, changed: 0, skipped: 0, errors: [] }

  for (const project of projects) {
    result.checked += 1
    try {
      const status = await fetchTaskStatus(token, project.clickup_task_id!)

      const targetStage = mapStatusToStage(status)
      if (!targetStage) {
        result.skipped += 1
        continue
      }

      if (targetStage === project.current_stage) {
        result.skipped += 1
        continue
      }

      const progressPercent = Math.round((targetStage / 8) * 100)
      const { error: updateError } = await admin
        .from('projects')
        .update({ current_stage: targetStage, progress_percent: progressPercent })
        .eq('id', project.id)

      if (updateError) throw new Error(updateError.message)

      await admin.from('updates').insert({
        project_id: project.id,
        type: 'status',
        message: `סנכרון ClickUp: סטטוס "${status}" עדכן לשלב ${targetStage}`,
      })

      await recordProjectStageTransition(project, project.current_stage, targetStage)
      await sendProjectStageNotification(project, targetStage)
      result.changed += 1
    } catch (error) {
      const message = error instanceof Error ? error.message : 'שגיאה לא ידועה'
      result.errors.push({ projectId: project.id, message })
    }
  }

  return result
}
