import { createAdminClient } from '@/lib/supabase/admin'
import type { ChecklistItem } from '@/types/database'
import { DEFAULT_CHECKLIST_ITEMS } from '@/lib/checklist-defaults'
import {
  GLOBAL_CHECKLIST_SETTING_KEY,
  mergeWithDefaults,
  normalizeChecklistItems,
} from '@/lib/checklist-utils'

function stripProjectState(item: ChecklistItem): ChecklistItem {
  return {
    ...item,
    checked: false,
    client_content: null,
    automation_status: 'idle',
    automation_note: null,
    automation_updated_at: null,
  }
}

export function buildGlobalTemplate(items: ChecklistItem[]): ChecklistItem[] {
  return normalizeChecklistItems(items).map(stripProjectState)
}

export function mergeProjectItemsWithGlobal(
  projectItems: ChecklistItem[],
  globalItems: ChecklistItem[]
): ChecklistItem[] {
  const existing = normalizeChecklistItems(projectItems)
  const existingMap = new Map(existing.map((item) => [item.id, item]))

  const mergedFromGlobal = globalItems.map((globalItem) => {
    const current = existingMap.get(globalItem.id)
    if (!current) return stripProjectState(globalItem)

    return {
      ...globalItem,
      checked: current.checked ?? false,
      client_content: current.client_content ?? null,
      automation_status: current.automation_status ?? 'idle',
      automation_note: current.automation_note ?? null,
      automation_updated_at: current.automation_updated_at ?? null,
    }
  })

  const extras = existing.filter((item) => !globalItems.some((globalItem) => globalItem.id === item.id))
  return [...mergedFromGlobal, ...extras]
}

export async function getGlobalChecklistTemplate(): Promise<ChecklistItem[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const { data } = await admin
    .from('app_settings')
    .select('value')
    .eq('key', GLOBAL_CHECKLIST_SETTING_KEY)
    .maybeSingle()

  const raw = (data?.value as string | undefined)?.trim()
  if (!raw) return normalizeChecklistItems(DEFAULT_CHECKLIST_ITEMS)

  try {
    const parsed = JSON.parse(raw) as ChecklistItem[]
    if (!Array.isArray(parsed)) {
      return normalizeChecklistItems(DEFAULT_CHECKLIST_ITEMS)
    }
    const normalized = normalizeChecklistItems(parsed)
    return mergeWithDefaults(normalized)
  } catch {
    return normalizeChecklistItems(DEFAULT_CHECKLIST_ITEMS)
  }
}

export async function saveGlobalChecklistTemplate(items: ChecklistItem[]): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const payload = JSON.stringify(buildGlobalTemplate(items))

  await admin
    .from('app_settings')
    .upsert(
      { key: GLOBAL_CHECKLIST_SETTING_KEY, value: payload, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    )
}
