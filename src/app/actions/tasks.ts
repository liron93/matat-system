'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { getAppUrl, sendEmail } from '@/lib/email'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const adminDb = () => createAdminClient() as any

async function getClientContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'לא מחובר' as const }

  const { data: clientRaw } = await supabase
    .from('clients')
    .select('id, name, email')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  const client = clientRaw as { id: string; name: string; email: string } | null
  if (!client) return { error: 'לא נמצא לקוח' as const }

  return { client }
}

async function getOwnedTask(taskId: string, clientId: string) {
  const { data } = await adminDb()
    .from('client_tasks')
    .select('id, title, is_completed, project_id, client_can_complete, projects!inner(id, name, client_id)')
    .eq('id', taskId)
    .maybeSingle()

  const row = data as {
    id: string
    title: string
    is_completed: boolean
    project_id: string
    client_can_complete: boolean
    projects: { id: string; name: string; client_id: string } | null
  } | null

  if (!row || !row.projects || row.projects.client_id !== clientId) {
    return null
  }

  return row
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Toggle a task's completion state. completedBy = 'client' | 'admin' */
export async function completeTask(
  taskId: string,
  isCompleted: boolean,
  completedBy: 'client' | 'admin' = 'client'
): Promise<{ error?: string }> {
  const context = await getClientContext()
  if ('error' in context) return { error: context.error }

  const task = await getOwnedTask(taskId, context.client.id)
  if (!task) return { error: 'אין גישה למשימה זו' }
  if (!task.client_can_complete) return { error: 'רק הצוות יכול לסמן משימה זו כהושלמה' }

  const payload = {
    is_completed: isCompleted,
    completed_at: isCompleted ? new Date().toISOString() : null,
    completed_by: isCompleted ? completedBy : null,
  }

  let { error } = await adminDb()
    .from('client_tasks')
    .update(payload)
    .eq('id', taskId)

  // Backward-compatible fallback if DB is missing completed_by.
  if (error?.message?.includes('completed_by')) {
    const { error: fallbackError } = await adminDb()
      .from('client_tasks')
      .update({
        is_completed: isCompleted,
        completed_at: isCompleted ? new Date().toISOString() : null,
      })
      .eq('id', taskId)
    error = fallbackError
  }

  if (error) return { error: `שגיאה בעדכון המשימה: ${error.message}` }

  revalidatePath('/tasks')
  revalidatePath('/dashboard')
  revalidatePath('/admin/projects')
  return {}
}

export async function submitTaskClientResponse(
  taskId: string,
  note: string,
  markCompleted = false
): Promise<{ error?: string }> {
  const trimmed = note.trim()
  if (!trimmed) return { error: 'יש להזין הערה לפני שליחה' }

  const context = await getClientContext()
  if ('error' in context) return { error: context.error }

  const task = await getOwnedTask(taskId, context.client.id)
  if (!task) return { error: 'אין גישה למשימה זו' }
  if (markCompleted && !task.client_can_complete) return { error: 'רק הצוות יכול לסמן משימה זו כהושלמה' }

  const now = new Date().toISOString()
  const updatePayload: Record<string, unknown> = {
    client_note: trimmed,
    client_note_updated_at: now,
  }

  if (markCompleted) {
    updatePayload.is_completed = true
    updatePayload.completed_at = now
    updatePayload.completed_by = 'client'
  }

  let { error } = await adminDb()
    .from('client_tasks')
    .update(updatePayload)
    .eq('id', taskId)

  if (error?.message?.includes('completed_by')) {
    const fallbackPayload: Record<string, unknown> = {
      client_note: trimmed,
      client_note_updated_at: now,
      ...(markCompleted ? {
        is_completed: true,
        completed_at: now,
      } : {}),
    }
    const { error: fallbackError } = await adminDb()
      .from('client_tasks')
      .update(fallbackPayload)
      .eq('id', taskId)
    error = fallbackError
  }

  if (error?.message?.includes('client_note')) {
    return { error: 'חסרות עמודות הערות בטבלת המשימות. צריך להריץ את מיגרציה 008.' }
  }
  if (error) return { error: `שגיאה בשמירת ההערה: ${error.message}` }

  const { data: adminsRaw } = await adminDb()
    .from('admins')
    .select('email')
  const adminEmails = ((adminsRaw ?? []) as Array<{ email: string }>)
    .map((a) => a.email?.trim())
    .filter(Boolean)

  if (adminEmails.length > 0) {
    const appUrl = await getAppUrl()
    const subject = `תגובה חדשה מהלקוח למשימה: ${task.title}`
    const html = `
      <div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.7;color:#111827;">
        <h2 style="margin:0 0 10px;">תגובה חדשה ממשתמש לקוח</h2>
        <p style="margin:0 0 8px;"><strong>לקוח:</strong> ${escapeHtml(context.client.name)}</p>
        <p style="margin:0 0 8px;"><strong>פרויקט:</strong> ${escapeHtml(task.projects?.name ?? '')}</p>
        <p style="margin:0 0 8px;"><strong>משימה:</strong> ${escapeHtml(task.title)}</p>
        <p style="margin:0 0 6px;"><strong>הערה:</strong></p>
        <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:12px;white-space:pre-wrap;">${escapeHtml(trimmed)}</div>
        <p style="margin:14px 0 0;">
          <a href="${appUrl}/admin/projects/${task.project_id}" style="color:#2563eb;">פתיחת הפרויקט באדמין</a>
        </p>
      </div>
    `
    await sendEmail({
      to: adminEmails,
      subject: markCompleted ? `${subject} (וסומנה כהושלמה)` : subject,
      html,
    })
  }

  revalidatePath('/tasks')
  revalidatePath('/dashboard')
  revalidatePath(`/admin/projects/${task.project_id}`)
  revalidatePath('/admin/projects')
  return {}
}

/** Client adds their own task */
export async function clientAddTask(
  projectId: string,
  title: string
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'לא מחובר' }

  // Verify the project belongs to this client
  const { data: clientRaw } = await supabase
    .from('clients')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  const client = clientRaw as { id: string } | null
  if (!client) return { error: 'לא נמצא לקוח' }

  const { data: projectRaw } = await supabase
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('client_id', client.id)
    .maybeSingle()
  if (!projectRaw) return { error: 'אין גישה לפרויקט' }

  const { error } = await adminDb()
    .from('client_tasks')
    .insert({
      project_id: projectId,
      title: title.trim(),
      is_urgent: false,
    })

  if (error) return { error: `שגיאה בהוספת המשימה: ${error.message}` }

  revalidatePath('/tasks')
  return {}
}
