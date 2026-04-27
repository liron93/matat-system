'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { ChecklistItem } from '@/types/database'
import { normalizeChecklistItems, mergeWithDefaults } from '@/lib/checklist-utils'
import { getGlobalChecklistTemplate } from '@/lib/checklist-global'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function adminDb() { return createAdminClient() as any }

/** Verify the logged-in user owns this project. Returns clientId or null. */
async function verifyClientProject(
  projectId: string
): Promise<string | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: clientRaw } = await supabase
    .from('clients')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  const clientRow = clientRaw as { id: string } | null
  if (!clientRow) return null

  const { data: projectRaw } = await supabase
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('client_id', clientRow.id)
    .maybeSingle()
  const project = projectRaw as { id: string } | null
  if (!project) return null

  return clientRow.id
}

/** Fetch checklist items via admin client (bypasses RLS), merged with any new defaults. */
async function fetchItems(projectId: string): Promise<ChecklistItem[] | null> {
  const globalTemplate = await getGlobalChecklistTemplate()
  const { data: raw } = await adminDb()
    .from('launch_checklists')
    .select('items')
    .eq('project_id', projectId)
    .maybeSingle()
  const row = raw as { items: unknown } | null
  if (!row || !Array.isArray(row.items)) return null
  return mergeWithDefaults(normalizeChecklistItems(row.items as ChecklistItem[]), globalTemplate)
}

async function ensureItems(projectId: string): Promise<{ items: ChecklistItem[] } | { error: string }> {
  const existing = await fetchItems(projectId)
  if (existing) return { items: existing }

  // Row doesn't exist — create it with default items
  const seedItems = normalizeChecklistItems(await getGlobalChecklistTemplate())
  const { error } = await adminDb()
    .from('launch_checklists')
    .insert({ project_id: projectId, items: seedItems })

  if (error) return { error: `שגיאת DB ביצירת הצ׳קליסט: ${error.message}` }
  return { items: seedItems }
}

/**
 * Save a client's edited content for a single checklist item.
 * Also marks the item as checked.
 */
export async function saveChecklistItemContent(
  projectId: string,
  itemId: string,
  content: string,
  checked?: boolean
): Promise<{ error?: string }> {
  const clientId = await verifyClientProject(projectId)
  if (!clientId) return { error: 'אין גישה לפרויקט' }

  const ensured = await ensureItems(projectId)
  if ('error' in ensured) return { error: ensured.error }

  const targetItem = ensured.items.find((i) => i.id === itemId)
  const canComplete = targetItem?.client_can_complete ?? false
  const nextChecked = canComplete && typeof checked === 'boolean' ? checked : targetItem?.checked ?? false

  const updatedItems = ensured.items.map((item) =>
    item.id === itemId
      ? {
          ...item,
          client_content: content.trim() || null,
          checked: nextChecked,
        }
      : item
  )

  const { error } = await adminDb()
    .from('launch_checklists')
    .update({ items: updatedItems })
    .eq('project_id', projectId)

  if (error) return { error: `שגיאה בשמירה: ${error.message}` }

  // Add update entry to the project's update log
  const savedItem = ensured.items.find((i) => i.id === itemId)
  if (savedItem) {
    await adminDb().from('updates').insert({
      project_id: projectId,
      type: 'action',
      message: `הלקוח הגיש תוכן לפריט צ׳קליסט: "${savedItem.text}"`,
    })
  }

  revalidatePath('/checklist')
  revalidatePath('/updates')
  revalidatePath(`/admin/projects/${projectId}`)
  return {}
}

/**
 * Toggle a checklist item's checked state (for items without content).
 */
export async function toggleChecklistItem(
  projectId: string,
  itemId: string,
  checked: boolean
): Promise<{ error?: string }> {
  const clientId = await verifyClientProject(projectId)
  if (!clientId) return { error: 'אין גישה לפרויקט' }

  const ensured = await ensureItems(projectId)
  if ('error' in ensured) return { error: ensured.error }

  const targetItem = ensured.items.find((i) => i.id === itemId)
  if (!targetItem?.client_can_complete) return { error: 'רק הצוות יכול לסמן פריט זה כהושלם' }

  const updatedItems = ensured.items.map((item) =>
    item.id === itemId ? { ...item, checked } : item
  )

  const { error } = await adminDb()
    .from('launch_checklists')
    .update({ items: updatedItems })
    .eq('project_id', projectId)

  if (error) return { error: `שגיאה בשמירה: ${error.message}` }

  revalidatePath('/checklist')
  return {}
}
