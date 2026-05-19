'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { Database, Project } from '@/types/database'
import { getAppUrl, sendEmail, sendTemplateByTrigger, renderEmailLayout } from '@/lib/email'
import { normalizeChecklistItems } from '@/lib/checklist-utils'
import { getStageName } from '@/lib/project-stages'
import {
  recordProjectStageTransition,
  sendProjectStageNotification,
} from '@/lib/project-workflows'
import {
  getGlobalChecklistTemplate,
  saveGlobalChecklistTemplate,
} from '@/lib/checklist-global'
import { upsertShopifyPageByHandle, updateShopifyPolicy, applyFooterContact, applyContactPage, syncContactPolicyLinks } from '@/lib/shopify'
import { requireAdmin, requireProjectAccess } from '@/lib/auth'

type ProjectUpdate = Database['public']['Tables']['projects']['Update']
type ProjectInsert = Database['public']['Tables']['projects']['Insert']
type TaskInsert = Database['public']['Tables']['client_tasks']['Insert']
type UpdateInsert = Database['public']['Tables']['updates']['Insert']
type WorkJournalInsert = Database['public']['Tables']['work_journal_entries']['Insert']
type ClientInsert = Database['public']['Tables']['clients']['Insert']
type NoteInsert = Database['public']['Tables']['internal_notes']['Insert']

/** Returns admin client cast for write ops (supabase-js v2 generic inference issue) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function adminWrite() { return createAdminClient() as any }

// ─── Project actions ──────────────────────────────────────────────────────────

/** Kanban drag-and-drop: move a project to a new stage */
async function assertChecklistComplete(projectId: string): Promise<{ error?: string }> {
  const { data: rowRaw } = await adminWrite()
    .from('launch_checklists')
    .select('items')
    .eq('project_id', projectId)
    .maybeSingle()
  const row = rowRaw as { items: ChecklistItem[] } | null
  if (!row?.items?.length) return { error: 'לא נמצא צ׳קליסט לפרויקט. יש ליצור ולהשלים אותו לפני מעבר לשלב 9.' }
  const incomplete = normalizeChecklistItems(row.items).filter((i) => !i.checked).length
  if (incomplete > 0) return { error: `לא ניתן לעבור לשלב עלייה לאוויר — נותרו ${incomplete} פריטים לא מושלמים בצ׳קליסט.` }
  return {}
}

export async function moveProjectStage(
  projectId: string,
  newStage: number
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const admin = createAdminClient()

  const { data: currentRaw } = await admin
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .single()
  const current = currentRaw as Project | null

  if (!current || current.current_stage === newStage) return {}

  if (newStage === 9) {
    const check = await assertChecklistComplete(projectId)
    if (check.error) return check
  }

  const newProgress = Math.round((newStage / 8) * 100)

  const updatePayload: ProjectUpdate = {
    current_stage: newStage,
    progress_percent: newProgress,
  }

  const { error } = await adminWrite()
    .from('projects')
    .update(updatePayload)
    .eq('id', projectId)

  if (error) return { error: 'שגיאה בעדכון השלב' }

  const stageName = getStageName(newStage)
  const stageUpdatePayload: UpdateInsert = {
    project_id: projectId,
    type: 'status',
    message: `הפרויקט עבר לשלב: ${stageName}`,
  }
  await adminWrite().from('updates').insert(stageUpdatePayload)
  await recordProjectStageTransition(current, current.current_stage, newStage)

  // Send stage email (fire-and-forget — don't block on errors)
  const updatedProject: Project = { ...current, current_stage: newStage }
  sendProjectStageNotification(updatedProject, newStage).catch(console.error)

  revalidatePath('/admin/kanban')
  revalidatePath('/admin/projects')
  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

export async function updateProject(
  id: string,
  formData: FormData
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(id)
  if (accessError) return accessError
  const admin = createAdminClient()

  const newStage = parseInt(formData.get('current_stage') as string)
  const newProgress = Math.round((newStage / 8) * 100)

  // Fetch current stage to detect changes
  const { data: currentRaw } = await admin
    .from('projects')
    .select('*')
    .eq('id', id)
    .single()
  const current = currentRaw as Project | null

  const stageChanged = current && current.current_stage !== newStage

  if (stageChanged && newStage === 9) {
    const check = await assertChecklistComplete(id)
    if (check.error) return check
  }

  const newShopifyToken = (formData.get('shopify_admin_access_token') as string).trim()

  const updatePayload: ProjectUpdate = {
    name: (formData.get('name') as string).trim(),
    client_name: (formData.get('client_name') as string).trim(),
    current_stage: newStage,
    progress_percent: newProgress,
    status: formData.get('status') as 'active' | 'completed' | 'on_hold',
    start_date: (formData.get('start_date') as string) || null,
    build_start_date: (formData.get('build_start_date') as string) || null,
    estimated_end: (formData.get('estimated_end') as string) || null,
    pm_name: (formData.get('pm_name') as string).trim() || null,
    designer_name: (formData.get('designer_name') as string).trim() || null,
    developer_name: (formData.get('developer_name') as string).trim() || null,
    clickup_task_id: (formData.get('clickup_task_id') as string).trim() || null,
    shopify_store_domain: (formData.get('shopify_store_domain') as string).trim() || null,
    teams_group_id: (formData.get('teams_group_id') as string).trim() || null,
    teams_channel_id: (formData.get('teams_channel_id') as string).trim() || null,
    training_completed: formData.get('training_completed') === 'on',
  }

  if (newShopifyToken) {
    updatePayload.shopify_admin_access_token = newShopifyToken
  }

  const { error } = await adminWrite()
    .from('projects')
    .update(updatePayload)
    .eq('id', id)

  if (error) return { error: `שגיאה בשמירת הפרויקט: ${error.message}` }

  // Auto-create update entry on stage change + send email
  if (stageChanged) {
    const stageName = getStageName(newStage)
    const stageUpdatePayload: UpdateInsert = {
      project_id: id,
      type: 'status',
      message: `הפרויקט עבר לשלב: ${stageName}`,
    }
    await adminWrite().from('updates').insert(stageUpdatePayload)
    await recordProjectStageTransition(current!, current!.current_stage, newStage)

    // Build updated project object for email (merge form fields into current)
    const updatedProject: Project = {
      ...current!,
      current_stage: newStage,
      name: (updatePayload.name as string) ?? current!.name,
      pm_name: (updatePayload.pm_name as string | null) ?? current!.pm_name,
      designer_name: (updatePayload.designer_name as string | null) ?? current!.designer_name,
      developer_name: (updatePayload.developer_name as string | null) ?? current!.developer_name,
      estimated_end: (updatePayload.estimated_end as string | null) ?? current!.estimated_end,
    }
    sendProjectStageNotification(updatedProject, newStage).catch(console.error)
  }

  revalidatePath(`/admin/projects/${id}`)
  revalidatePath('/admin/projects')
  return {}
}

export async function createProject(
  formData: FormData
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const globalChecklistTemplate = await getGlobalChecklistTemplate()
  const projectInsertPayload: ProjectInsert = {
    client_id: formData.get('client_id') as string,
    name: (formData.get('name') as string).trim(),
    client_name: (formData.get('client_name') as string).trim(),
    current_stage: 1,
    progress_percent: Math.round((1 / 8) * 100),
    status: 'active',
    start_date: (formData.get('start_date') as string) || null,
    build_start_date: (formData.get('build_start_date') as string) || null,
    estimated_end: (formData.get('estimated_end') as string) || null,
    pm_name: (formData.get('pm_name') as string).trim() || null,
    designer_name: (formData.get('designer_name') as string).trim() || null,
    developer_name: (formData.get('developer_name') as string).trim() || null,
    clickup_task_id: (formData.get('clickup_task_id') as string).trim() || null,
    shopify_store_domain: (formData.get('shopify_store_domain') as string).trim() || null,
    shopify_admin_access_token: (formData.get('shopify_admin_access_token') as string).trim() || null,
    shopify_terms_handle: (formData.get('shopify_terms_handle') as string).trim() || 'terms-and-conditions',
    shopify_privacy_handle: (formData.get('shopify_privacy_handle') as string).trim() || 'privacy-policy',
  }

  const { data: createdProjectRaw, error } = await adminWrite()
    .from('projects')
    .insert(projectInsertPayload)
    .select('*')
    .single()

  if (error) return { error: 'שגיאה ביצירת הפרויקט' }

  const createdProject = createdProjectRaw as Project

  const { error: checklistError } = await adminWrite()
    .from('launch_checklists')
    .insert({
      project_id: createdProject.id,
      items: normalizeChecklistItems(globalChecklistTemplate),
    })

  if (checklistError) {
    await adminWrite().from('projects').delete().eq('id', createdProject.id)
    return { error: 'הפרויקט נוצר אבל הצ׳קליסט ההתחלתי לא נשמר' }
  }

  const admin = createAdminClient()
  const { data: clientRaw } = await admin
    .from('clients')
    .select('email, name')
    .eq('id', createdProject.client_id)
    .maybeSingle()
  const client = clientRaw as { email: string; name: string } | null

  if (client) {
    const appUrl = await getAppUrl()
    sendTemplateByTrigger('project_created', client.email, {
      client_name: client.name,
      project_name: createdProject.name,
      pm_name: createdProject.pm_name,
      designer_name: createdProject.designer_name,
      estimated_end: createdProject.estimated_end,
      portal_url: appUrl,
    }).catch(console.error)
  }

  await recordProjectStageTransition(createdProject, null, 1, createdProject.created_at)

  revalidatePath('/admin/projects')
  return {}
}

// ─── Task actions ─────────────────────────────────────────────────────────────

export async function addTask(
  projectId: string,
  formData: FormData
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const taskPayload: TaskInsert = {
    project_id: projectId,
    title: (formData.get('title') as string).trim(),
    is_urgent: formData.get('is_urgent') === 'true',
    due_date: (formData.get('due_date') as string) || null,
    client_can_complete: formData.get('client_can_complete') === 'true',
  }

  const { error } = await adminWrite().from('client_tasks').insert(taskPayload)

  if (error) return { error: 'שגיאה בהוספת המשימה' }

  // Notify client of new task
  const admin = createAdminClient()
  const { data: projectRaw } = await admin
    .from('projects')
    .select('*, clients(email, name)')
    .eq('id', projectId)
    .maybeSingle()
  const project = projectRaw as (Project & { clients: { email: string; name: string } | null }) | null
  if (project?.clients) {
    const appUrl = await getAppUrl()
    sendTemplateByTrigger('task_assigned', project.clients.email, {
      client_name: project.clients.name,
      project_name: project.name,
      portal_url: appUrl,
      task_title: taskPayload.title,
    }).catch(console.error)
  }

  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

export async function deleteTask(
  taskId: string,
  projectId: string
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const { error } = await adminWrite()
    .from('client_tasks')
    .delete()
    .eq('id', taskId)

  if (error) return { error: 'שגיאה במחיקת המשימה' }

  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

// ─── Update actions ───────────────────────────────────────────────────────────

export async function addUpdate(
  projectId: string,
  formData: FormData
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const updatePayload: UpdateInsert = {
    project_id: projectId,
    type: formData.get('type') as 'status' | 'milestone' | 'action' | 'reminder',
    message: (formData.get('message') as string).trim(),
  }
  const { error } = await adminWrite().from('updates').insert(updatePayload)
  if (error) return { error: 'שגיאה בהוספת העדכון' }

  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

// ─── Work journal + weekly reports ───────────────────────────────────────────

export async function addWorkJournalEntry(
  projectId: string,
  formData: FormData
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const workerName = (formData.get('worker_name') as string).trim()
  const entryDate = (formData.get('entry_date') as string).trim()
  const rawItems = (formData.get('work_items') as string).trim()

  const workItems = rawItems
    .split('\n')
    .map((item) => item.replace(/^[\-\*\u2022\s]+/, '').trim())
    .filter(Boolean)

  if (!workerName) return { error: 'יש להזין שם עובד.' }
  if (!entryDate) return { error: 'יש לבחור תאריך.' }
  if (workItems.length === 0) return { error: 'יש להזין לפחות שורת עבודה אחת.' }

  const payload: WorkJournalInsert = {
    project_id: projectId,
    worker_name: workerName,
    entry_date: entryDate,
    work_items: workItems,
  }

  const { error } = await adminWrite().from('work_journal_entries').insert(payload)
  if (error) return { error: `שמירת היומן נכשלה: ${error.message}` }

  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

export async function deleteWorkJournalEntry(
  entryId: string,
  projectId: string
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const { error } = await adminWrite()
    .from('work_journal_entries')
    .delete()
    .eq('id', entryId)

  if (error) return { error: 'מחיקת רשומת היומן נכשלה.' }

  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

function formatEntryDate(date: string) {
  return new Intl.DateTimeFormat('he-IL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(date))
}

export async function sendWeeklyProjectReport(
  projectId: string
): Promise<{ error?: string; success?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const admin = createAdminClient()
  const appUrl = await getAppUrl()
  const lastWeek = new Date()
  lastWeek.setDate(lastWeek.getDate() - 7)
  const since = lastWeek.toISOString().slice(0, 10)

  const [{ data: projectRaw }, { data: entriesRaw }] = await Promise.all([
    admin
      .from('projects')
      .select('id, name, client_id, current_stage, estimated_end')
      .eq('id', projectId)
      .maybeSingle(),
    admin
      .from('work_journal_entries')
      .select('*')
      .eq('project_id', projectId)
      .gte('entry_date', since)
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false }),
  ])

  const project = projectRaw as Pick<Project, 'id' | 'name' | 'client_id' | 'current_stage' | 'estimated_end'> | null
  const entries = (entriesRaw ?? []) as Array<{
    entry_date: string
    worker_name: string
    work_items: string[] | null
  }>

  if (!project) return { error: 'הפרויקט לא נמצא.' }
  if (entries.length === 0) return { error: 'אין רשומות יומן מהשבוע האחרון לשליחה.' }

  const { data: clientRaw } = await admin
    .from('clients')
    .select('name, email')
    .eq('id', project.client_id)
    .maybeSingle()
  const client = clientRaw as { name: string; email: string } | null
  if (!client) return { error: 'לא נמצא לקוח משויך לפרויקט.' }

  const grouped = new Map<string, typeof entries>()
  for (const entry of entries) {
    const bucket = grouped.get(entry.entry_date) ?? []
    bucket.push(entry)
    grouped.set(entry.entry_date, bucket)
  }

  const dates = Array.from(grouped.keys()).sort((a, b) => b.localeCompare(a))
  const html = renderEmailLayout(`
    <div dir="rtl" style="text-align:right;">
      <h1 style="font-size:24px;color:#111827;margin:0 0 12px;">דוח שבועי לפרויקט ${project.name}</h1>
      <p style="font-size:15px;line-height:1.8;color:#374151;margin:0 0 20px;">
        שלום ${client.name}, מצורף סיכום העבודות שבוצעו בשבוע האחרון בפרויקט. הסטטוס הנוכחי הוא <strong>${getStageName(project.current_stage)}</strong>.
      </p>
      ${dates.map((date) => {
        const dayEntries = grouped.get(date) ?? []
        return `
          <div style="margin:0 0 20px;padding:18px;border:1px solid #e5e7eb;border-radius:12px;background:#f9fafb;">
            <p style="font-size:16px;font-weight:700;color:#111827;margin:0 0 12px;">${formatEntryDate(date)}</p>
            ${dayEntries.map((entry) => `
              <div style="margin:0 0 14px;">
                <p style="font-size:14px;font-weight:700;color:#2563eb;margin:0 0 8px;">${entry.worker_name}</p>
                <ul style="margin:0;padding-right:18px;color:#374151;line-height:1.9;">
                  ${(entry.work_items ?? []).map((item) => `<li>${item}</li>`).join('')}
                </ul>
              </div>
            `).join('')}
          </div>
        `
      }).join('')}
      <p style="font-size:14px;color:#6b7280;line-height:1.8;margin:8px 0 0;">
        ${project.estimated_end ? `צפי הסיום המעודכן: ${project.estimated_end}.<br/>` : ''}אפשר להמשיך לעקוב גם דרך פורטל הלקוחות.
      </p>
      <p style="margin:12px 0 0;"><a href="${appUrl}" style="color:#2563eb;">${appUrl}</a></p>
    </div>
  `)

  const result = await sendEmail({
    to: client.email,
    subject: `דוח שבועי — ${project.name}`,
    html,
  })

  if (result.error) return { error: result.error }

  await adminWrite().from('updates').insert({
    project_id: projectId,
    type: 'milestone',
    message: 'נשלח ללקוח דוח שבועי עם עדכוני יומן העבודה.',
  })

  revalidatePath(`/admin/projects/${projectId}`)
  return { success: 'הדוח השבועי נשלח ללקוח.' }
}

// ─── Launch checklist ─────────────────────────────────────────────────────────

import type { ChecklistItem } from '@/types/database'

export async function saveChecklist(
  projectId: string,
  items: ChecklistItem[]
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const admin = createAdminClient()
  const normalizedItems = normalizeChecklistItems(items)

  // Check if checklist exists
  const { data: existing } = await admin
    .from('launch_checklists')
    .select('id')
    .eq('project_id', projectId)
    .maybeSingle()

  if (existing) {
    const { error } = await adminWrite()
      .from('launch_checklists')
      .update({ items: normalizedItems })
      .eq('project_id', projectId)
    if (error) return { error: 'שגיאה בשמירת הצ׳קליסט' }
  } else {
    const { error } = await adminWrite()
      .from('launch_checklists')
      .insert({ project_id: projectId, items: normalizedItems })
    if (error) return { error: 'שגיאה ביצירת הצ׳קליסט' }
  }

  revalidatePath(`/admin/projects/${projectId}`)
  revalidatePath('/checklist')
  return {}
}

export async function saveGlobalChecklist(
  items: ChecklistItem[]
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const previousGlobalTemplate = await getGlobalChecklistTemplate()
  const normalizedItems = normalizeChecklistItems(items)

  // Find items that are new (present in new template but not in old)
  const previousIds = new Set(previousGlobalTemplate.map((i) => i.id))
  const newItems = normalizedItems.filter((i) => !previousIds.has(i.id))

  // Fetch all active projects and their checklist rows
  const [{ data: projectsRaw }, { data: checklistRowsRaw }] = await Promise.all([
    adminWrite().from('projects').select('id, name, current_stage, status'),
    adminWrite().from('launch_checklists').select('project_id, items'),
  ])

  const allProjects = (projectsRaw ?? []) as Array<{ id: string; name: string; current_stage: number; status: string }>
  const checklistRows = (checklistRowsRaw ?? []) as Array<{ project_id: string; items: ChecklistItem[] }>
  const checklistMap = new Map(checklistRows.map((r) => [r.project_id, r.items]))

  // Projects not yet launched = active & stage < 9
  const activeProjects = allProjects.filter((p) => p.status === 'active' && p.current_stage < 9)
  const activeProjectIds = new Set(activeProjects.map((p) => p.id))

  // Projects without a checklist row yet — snapshot them with previous template first
  const missingProjectIds = activeProjects.filter((p) => !checklistMap.has(p.id)).map((p) => p.id)
  if (missingProjectIds.length > 0) {
    const snapshotRows = missingProjectIds.map((projectId) => ({
      project_id: projectId,
      items: normalizeChecklistItems(previousGlobalTemplate),
    }))
    const { error } = await adminWrite().from('launch_checklists').insert(snapshotRows)
    if (error) return { error: `שגיאה בגיבוי הצ׳קליסטים הקיימים: ${error.message}` }
    // Add them to the map for the propagation step
    missingProjectIds.forEach((id, idx) => checklistMap.set(id, snapshotRows[idx].items))
  }

  // Propagate new items to all active projects
  if (newItems.length > 0) {
    const propagatePromises = Array.from(activeProjectIds).map(async (projectId) => {
      const existing = normalizeChecklistItems(checklistMap.get(projectId) ?? [])
      const existingIds = new Set(existing.map((i) => i.id))
      const toAdd = newItems.filter((i) => !existingIds.has(i.id))
      if (toAdd.length === 0) return

      const updated = [...existing, ...toAdd]
      await adminWrite()
        .from('launch_checklists')
        .upsert({ project_id: projectId, items: updated }, { onConflict: 'project_id' })

      // Create update entry for each affected project
      const itemNames = toAdd.map((i) => i.text).join(', ')
      await adminWrite().from('updates').insert({
        project_id: projectId,
        type: 'action',
        message: `נוספו פריטים חדשים לצ׳קליסט: ${itemNames}`,
      })
    })
    await Promise.all(propagatePromises)
  }

  await saveGlobalChecklistTemplate(normalizedItems)

  revalidatePath('/admin/checklist')
  revalidatePath('/admin/projects')
  revalidatePath('/updates')
  return {}
}

export async function runChecklistAutomation(
  projectId: string,
  itemId: string
): Promise<{ error?: string; message?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const admin = createAdminClient()

  const { data: checklistRaw } = await admin
    .from('launch_checklists')
    .select('items')
    .eq('project_id', projectId)
    .maybeSingle()

  const row = checklistRaw as { items: ChecklistItem[] } | null
  if (!row?.items) return { error: 'הצ׳קליסט לא נמצא' }

  const items = normalizeChecklistItems(row.items)
  const item = items.find((entry) => entry.id === itemId)
  if (!item) return { error: 'פריט צ׳קליסט לא נמצא' }
  if (!item.automation_key) return { error: 'לא הוגדרה אוטומציה לפריט זה' }
  if (!item.client_content?.trim()) return { error: 'אין תוכן לקוח להפעלת אוטומציה' }

  const { data: projectRaw } = await admin
    .from('projects')
    .select(
      'shopify_store_domain, shopify_admin_access_token, shopify_terms_handle, shopify_privacy_handle'
    )
    .eq('id', projectId)
    .maybeSingle()

  const project = projectRaw as {
    shopify_store_domain: string | null
    shopify_admin_access_token: string | null
    shopify_terms_handle: string | null
    shopify_privacy_handle: string | null
  } | null

  if (!project) return { error: 'הפרויקט לא נמצא' }
  if (!project.shopify_store_domain?.trim()) {
    return { error: 'חסר shopify_store_domain בפרויקט. יש להזין דומיין Shopify בהגדרות הפרויקט.' }
  }
  if (!project.shopify_admin_access_token?.trim()) {
    return { error: 'חסר shopify_admin_access_token בפרויקט. יש להזין Admin Access Token בהגדרות הפרויקט.' }
  }

  const shopifyConfig = {
    domain: project.shopify_store_domain,
    accessToken: project.shopify_admin_access_token,
    apiVersion: process.env.SHOPIFY_API_VERSION ?? '2024-10',
  }

  try {
    let successNote = 'בוצע בהצלחה ב-Shopify'

    if (item.automation_key === 'apply_terms_page') {
      // 1. Create/update page
      const pageResult = await upsertShopifyPageByHandle({
        handle: 'terms-and-conditions',
        title: 'תקנון',
        content: item.client_content,
        config: shopifyConfig,
      })
      if (pageResult.error) return { error: `האוטומציה נכשלה (עמוד): ${pageResult.error}` }

      // 2. Also update Settings > Policies > Terms of Service
      const policyResult = await updateShopifyPolicy({
        policyKey: 'terms_of_service',
        content: item.client_content,
        config: shopifyConfig,
      })
      // Policy update is best-effort — don't fail if it errors
      const policyNote = policyResult.error
        ? ` (הגדרות מדיניות: ${policyResult.error})`
        : ' + עודכן בהגדרות מדיניות'

      const contactLinksResult = await syncContactPolicyLinks(shopifyConfig)
      const contactLinksNote = contactLinksResult.error
        ? ` (קישורי תקנון/פרטיות בעמוד צור קשר: ${contactLinksResult.error})`
        : contactLinksResult.updated
        ? ' + עודכנו קישורי תקנון/פרטיות בעמוד צור קשר'
        : ''

      successNote = `${pageResult.action === 'created' ? 'נוצר עמוד תקנון' : 'עודכן עמוד תקנון'}${policyNote}${contactLinksNote}`

    } else if (item.automation_key === 'apply_privacy_page') {
      const pageResult = await upsertShopifyPageByHandle({
        handle: 'privacy-policy',
        title: 'מדיניות פרטיות',
        content: item.client_content,
        config: shopifyConfig,
      })
      if (pageResult.error) return { error: `האוטומציה נכשלה (עמוד): ${pageResult.error}` }

      const policyResult = await updateShopifyPolicy({
        policyKey: 'privacy_policy',
        content: item.client_content,
        config: shopifyConfig,
      })
      const policyNote = policyResult.error
        ? ` (הגדרות מדיניות: ${policyResult.error})`
        : ' + עודכן בהגדרות מדיניות'

      const contactLinksResult = await syncContactPolicyLinks(shopifyConfig)
      const contactLinksNote = contactLinksResult.error
        ? ` (קישורי תקנון/פרטיות בעמוד צור קשר: ${contactLinksResult.error})`
        : contactLinksResult.updated
        ? ' + עודכנו קישורי תקנון/פרטיות בעמוד צור קשר'
        : ''

      successNote = `${pageResult.action === 'created' ? 'נוצר עמוד מדיניות פרטיות' : 'עודכן עמוד מדיניות פרטיות'}${policyNote}${contactLinksNote}`

    } else if (item.automation_key === 'apply_accessibility_page') {
      const pageResult = await upsertShopifyPageByHandle({
        handle: 'accessibility',
        title: 'הצהרת נגישות',
        content: item.client_content,
        config: shopifyConfig,
      })
      if (pageResult.error) return { error: `האוטומציה נכשלה: ${pageResult.error}` }
      successNote = pageResult.action === 'created' ? 'נוצר עמוד הצהרת נגישות' : 'עודכן עמוד הצהרת נגישות'

    } else if (item.automation_key === 'apply_footer_contact') {
      const result = await applyFooterContact({
        content: item.client_content,
        config: shopifyConfig,
      })
      if (result.error) return { error: `האוטומציה נכשלה: ${result.error}` }
      successNote = (result.actions ?? []).join(', ') || 'פרטי תקשורת פוטר עודכנו'

    } else if (item.automation_key === 'apply_contact_page') {
      const result = await applyContactPage({
        content: item.client_content,
        config: shopifyConfig,
      })
      if (result.error) return { error: `האוטומציה נכשלה: ${result.error}` }
      successNote = (result.actions ?? []).join(', ') || 'פרטי תקשורת עמוד צור קשר עודכנו'

    } else {
      return { error: `מפתח אוטומציה לא נתמך: ${item.automation_key}` }
    }

    const now = new Date().toISOString()
    const updatedItems = items.map((entry) =>
      entry.id === itemId
        ? { ...entry, automation_status: 'done', automation_note: successNote, automation_updated_at: now }
        : entry
    )

    await adminWrite()
      .from('launch_checklists')
      .update({ items: updatedItems })
      .eq('project_id', projectId)

    revalidatePath(`/admin/projects/${projectId}`)
    revalidatePath('/checklist')
    return { message: successNote }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'שגיאת רשת לא ידועה'
    return { error: `האוטומציה נכשלה: ${message}` }
  }
}

// ─── Internal notes ───────────────────────────────────────────────────────────

export async function addNote(
  projectId: string,
  formData: FormData
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const notePayload: NoteInsert = {
    project_id: projectId,
    author: (formData.get('author') as string).trim(),
    content: (formData.get('content') as string).trim(),
  }

  const { error } = await adminWrite().from('internal_notes').insert(notePayload)

  if (error) return { error: `שגיאה בשמירת ההערה: ${error.message}` }

  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

// ─── Training actions ─────────────────────────────────────────────────────────

type TrainingInsert = Database['public']['Tables']['trainings']['Insert']

export async function addTraining(
  projectId: string,
  formData: FormData
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const payload: TrainingInsert = {
    project_id: projectId,
    title: (formData.get('title') as string).trim(),
    type: (formData.get('type') as string) || 'link',
    url: (formData.get('url') as string).trim(),
    notes: (formData.get('notes') as string).trim() || null,
  }

  const { error } = await adminWrite().from('trainings').insert(payload)
  if (error) return { error: `שגיאה בהוספת ההדרכה: ${error.message}` }

  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

export async function deleteTraining(
  trainingId: string,
  projectId: string
): Promise<{ error?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const { error } = await adminWrite()
    .from('trainings')
    .delete()
    .eq('id', trainingId)

  if (error) return { error: 'שגיאה במחיקת ההדרכה' }

  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

// ─── Client actions ───────────────────────────────────────────────────────────

export async function createClientWithAuth(
  formData: FormData
): Promise<{ error?: string }> {
  const adminCheck = await requireAdmin()
  if (adminCheck) return adminCheck
  const admin = createAdminClient()

  const email = (formData.get('email') as string).trim().toLowerCase()
  const name = (formData.get('name') as string).trim()
  const company_name = (formData.get('company_name') as string).trim() || null
  const phone = (formData.get('phone') as string).trim() || null
  const password = formData.get('password') as string

  // Create Supabase auth user
  const { data: authData, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    })

  if (authError || !authData.user) {
    if (authError?.message.includes('already been registered')) {
      return { error: 'כתובת האימייל כבר רשומה במערכת' }
    }
    return { error: 'שגיאה ביצירת חשבון המשתמש' }
  }

  // Insert client record
  const clientPayload: ClientInsert = {
    email,
    name,
    company_name,
    phone,
    auth_user_id: authData.user.id,
  }

  const { error: clientError } = await adminWrite().from('clients').insert(clientPayload)

  if (clientError) {
    // Cleanup: delete the auth user we just created
    await admin.auth.admin.deleteUser(authData.user.id)
    return { error: 'שגיאה ביצירת רשומת הלקוח' }
  }

  revalidatePath('/admin/clients')
  return {}
}


// ─── Teams sync ───────────────────────────────────────────────────────────────

export async function syncTeamsMessages(
  projectId: string
): Promise<{ error?: string; success?: string; details?: string }> {
  const authError = await requireAdmin()
  if (authError) return authError
  const accessError = await requireProjectAccess(projectId)
  if (accessError) return accessError
  const { data: projectRaw } = await adminWrite()
    .from('projects')
    .select('id, name, teams_group_id, teams_channel_id')
    .eq('id', projectId)
    .maybeSingle()

  const project = projectRaw as { id: string; name: string; teams_group_id: string | null; teams_channel_id: string | null } | null
  if (!project) return { error: 'הפרויקט לא נמצא.' }
  if (!project.teams_group_id) return { error: 'לא הוגדר Teams Group ID לפרויקט הזה.' }
  if (!project.teams_channel_id) return { error: 'לא הוגדר Teams Channel ID לפרויקט הזה.' }

  try {
    const { syncTeamsMessagesToJournal } = await import('@/lib/teams')
    const result = await syncTeamsMessagesToJournal(
      projectId,
      project.teams_group_id,
      project.teams_channel_id,
      7
    )

    revalidatePath(`/admin/projects/${projectId}`)

    const details = `נסרקו ${result.processed} הודעות, נשמרו ${result.saved}, דולגו ${result.skipped}`
    if (result.errors.length > 0) {
      return { success: details, details: `שגיאות: ${result.errors.join(', ')}` }
    }
    return { success: details }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'שגיאה בסנכרון Teams' }
  }
}
