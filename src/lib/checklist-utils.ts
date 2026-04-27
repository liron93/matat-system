import type { ChecklistItem } from '@/types/database'
import { DEFAULT_CHECKLIST_ITEMS } from './checklist-defaults'

/** Merges any default items whose IDs are missing from saved items (appended at end). */
export function mergeWithDefaults(saved: ChecklistItem[], defaults: ChecklistItem[] = DEFAULT_CHECKLIST_ITEMS): ChecklistItem[] {
  const existingIds = new Set(saved.map((i) => i.id))
  const missing = defaults.filter((d) => !existingIds.has(d.id))
  return missing.length > 0 ? [...saved, ...missing.map(normalizeChecklistItem)] : saved
}

export const CHECKLIST_KIND_OPTIONS = [
  { value: 'qa', label: 'בדיקה' },
  { value: 'content', label: 'הזנת תוכן' },
  { value: 'personal', label: 'משימה אישית' },
] as const

export const CHECKLIST_VISIBILITY_OPTIONS = [
  { value: 'client', label: 'לקוח רואה' },
  { value: 'admin', label: 'אדמין בלבד' },
] as const

export const CHECKLIST_AUTOMATION_OPTIONS = [
  { value: '', label: 'ללא אוטומציה' },
  { value: 'apply_terms_page', label: 'הזנת תקנון (עמוד + הגדרות)' },
  { value: 'apply_privacy_page', label: 'הזנת מדיניות פרטיות אוטומטית' },
  { value: 'apply_accessibility_page', label: 'הצהרת נגישות (עמוד)' },
  { value: 'apply_footer_contact', label: 'אמצעי תקשורת — פוטר' },
  { value: 'apply_contact_page', label: 'אמצעי תקשורת — עמוד צור קשר' },
] as const

export function normalizeChecklistItem(item: ChecklistItem): ChecklistItem {
  return {
    ...item,
    topic: item.topic ?? null,
    task_kind: item.task_kind ?? 'personal',
    visibility: item.visibility ?? 'client',
    client_can_complete: item.client_can_complete ?? false,
    automation_key: item.automation_key ?? null,
    automation_status: item.automation_status ?? 'idle',
    automation_note: item.automation_note ?? null,
    automation_updated_at: item.automation_updated_at ?? null,
  }
}

export function normalizeChecklistItems(items: ChecklistItem[]): ChecklistItem[] {
  return items.map(normalizeChecklistItem)
}

export function isClientVisibleItem(item: ChecklistItem): boolean {
  return (item.visibility ?? 'client') === 'client'
}

export const GLOBAL_CHECKLIST_SETTING_KEY = 'global_checklist_template'

// ─── Legacy migration ─────────────────────────────────────────────────────────

const LEGACY_CONTACT_PREFIX = '__MATAT_CONTACT__'

/**
 * Try to parse the old v1 ContactChecklistPayload format and convert it to
 * the new FooterContactPayload so existing data migrates gracefully.
 */
export function parseLegacyContactAsFooter(raw: string | null | undefined): FooterContactPayload | null {
  if (!raw?.trim()) return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith(LEGACY_CONTACT_PREFIX)) return null
  try {
    const parsed = JSON.parse(trimmed.slice(LEGACY_CONTACT_PREFIX.length)) as {
      format?: string
      base?: { phone?: string; email?: string; instagram?: string; facebook?: string }
    }
    if (!parsed?.base) return null
    const b = parsed.base
    return {
      ...emptyFooterContactPayload(),
      phone: b.phone ?? '',
      instagram_link: b.instagram ?? '',
      facebook_link: b.facebook ?? '',
    }
  } catch { return null }
}

/**
 * Try to parse the old v1 format into ContactPagePayload.
 */
export function parseLegacyContactAsPage(raw: string | null | undefined): ContactPagePayload | null {
  if (!raw?.trim()) return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith(LEGACY_CONTACT_PREFIX)) return null
  try {
    const parsed = JSON.parse(trimmed.slice(LEGACY_CONTACT_PREFIX.length)) as {
      format?: string
      base?: { phone?: string; email?: string; instagram?: string; facebook?: string }
      contact_page?: { phone?: string; email?: string; instagram?: string; facebook?: string } | null
    }
    if (!parsed?.base) return null
    const src = parsed.contact_page ?? parsed.base
    return {
      ...emptyContactPagePayload(),
      phone: src.phone ?? parsed.base.phone ?? '',
      email: src.email ?? parsed.base.email ?? '',
      instagram_link: src.instagram ?? '',
      facebook_link: src.facebook ?? '',
    }
  } catch { return null }
}

// ─── Footer contact payload ───────────────────────────────────────────────────

export const FOOTER_CONTACT_PREFIX = '__MATAT_FOOTER__'

export interface FooterContactPayload {
  format: 'v2_footer'
  phone: string
  whatsapp: string
  address: string
  address_link: string
  instagram_name: string
  instagram_link: string
  facebook_name: string
  facebook_link: string
  tiktok_name: string
  tiktok_link: string
}

export function emptyFooterContactPayload(): FooterContactPayload {
  return {
    format: 'v2_footer',
    phone: '',
    whatsapp: '',
    address: '',
    address_link: '',
    instagram_name: '',
    instagram_link: '',
    facebook_name: '',
    facebook_link: '',
    tiktok_name: '',
    tiktok_link: '',
  }
}

export function serializeFooterContactPayload(payload: FooterContactPayload): string {
  return `${FOOTER_CONTACT_PREFIX}${JSON.stringify(payload)}`
}

export function parseFooterContactPayload(raw: string | null | undefined): FooterContactPayload | null {
  if (!raw?.trim()) return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith(FOOTER_CONTACT_PREFIX)) return null
  try {
    const parsed = JSON.parse(trimmed.slice(FOOTER_CONTACT_PREFIX.length)) as Partial<FooterContactPayload>
    if (parsed?.format !== 'v2_footer') return null
    return { ...emptyFooterContactPayload(), ...parsed, format: 'v2_footer' }
  } catch { return null }
}

// ─── Contact page payload ─────────────────────────────────────────────────────

export const CONTACT_PAGE_PREFIX = '__MATAT_CONTACT_PAGE__'

export interface ContactPagePayload {
  format: 'v2_contact_page'
  phone: string
  email: string
  instagram_name: string  // display name / handle
  instagram_link: string  // full URL
  facebook_name: string   // display name
  facebook_link: string   // full URL
}

export function emptyContactPagePayload(): ContactPagePayload {
  return {
    format: 'v2_contact_page',
    phone: '', email: '',
    instagram_name: '', instagram_link: '',
    facebook_name: '', facebook_link: '',
  }
}

export function serializeContactPagePayload(payload: ContactPagePayload): string {
  return `${CONTACT_PAGE_PREFIX}${JSON.stringify(payload)}`
}

export function parseContactPagePayload(raw: string | null | undefined): ContactPagePayload | null {
  if (!raw?.trim()) return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith(CONTACT_PAGE_PREFIX)) return null
  try {
    const parsed = JSON.parse(trimmed.slice(CONTACT_PAGE_PREFIX.length)) as Partial<ContactPagePayload>
    if (parsed?.format !== 'v2_contact_page') return null
    return { ...emptyContactPagePayload(), ...parsed, format: 'v2_contact_page' }
  } catch { return null }
}
