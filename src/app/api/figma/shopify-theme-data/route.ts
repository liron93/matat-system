import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMainTheme, getThemeAsset, listThemeAssets } from '@/lib/shopify'
import { requireAdminResponse } from '@/lib/auth'

interface SchemaSettingOption { value: string; label: string }
interface SchemaSetting { id?: string; type?: string; label?: string; options?: SchemaSettingOption[] }
interface SchemaJson { name?: string; settings?: SchemaSetting[] }

// ─── Translation resolver ─────────────────────────────────────────────────────

function getNestedValue(obj: Record<string, unknown>, path: string): string | null {
  const parts = path.split('.')
  let current: unknown = obj
  for (const part of parts) {
    if (current === null || typeof current !== 'object') return null
    current = (current as Record<string, unknown>)[part]
  }
  return typeof current === 'string' ? current : null
}

function resolveTranslation(key: string, translations: Record<string, unknown>): string | null {
  if (!key.startsWith('t:')) return key
  const path = key.slice(2)
  return getNestedValue(translations, path) // null if not found — caller should fall back
}

function resolveSchemaTranslations(schema: SchemaJson, translations: Record<string, unknown>): SchemaJson {
  return {
    ...schema,
    name: schema.name ? (resolveTranslation(schema.name, translations) ?? undefined) : schema.name,
    settings: schema.settings?.map((s) => ({
      ...s,
      label: s.label ? (resolveTranslation(s.label, translations) ?? s.label.split('.').pop() ?? s.label) : s.label,
      options: s.options?.map((opt) => ({
        value: opt.value,
        label: opt.label ? (resolveTranslation(opt.label, translations) ?? opt.label.split('.').pop() ?? opt.label) : opt.label,
      })),
    })),
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractSchema(liquidContent: string): SchemaJson | null {
  const match = liquidContent.match(/\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/i)
  if (!match) return null
  try { return JSON.parse(match[1]) as SchemaJson } catch { return null }
}

function filenameToLabel(filename: string): string {
  return filename.replace(/\.liquid$/, '').replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function getSelectOptions(schema: SchemaJson, settingId: string): SchemaSettingOption[] {
  return schema.settings?.find((s) => s.id === settingId && s.type === 'select')?.options ?? []
}

function normalizeDomain(raw: string): string {
  return raw.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')
}

// Fetch rendered HTML via Shopify Section Rendering API
// Returns null if store is password-protected or unreachable
async function fetchSectionPreviews(domain: string, keys: string[]): Promise<Record<string, string> | null> {
  if (keys.length === 0) return {}
  try {
    const url = `https://${domain}/?sections=${keys.map(encodeURIComponent).join(',')}`
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    const contentType = res.headers.get('content-type') ?? ''
    if (!contentType.includes('application/json')) return null // password page returns HTML
    return await res.json() as Record<string, string>
  } catch {
    return null
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  const { projectId } = await request.json() as { projectId?: string }
  if (!projectId) return NextResponse.json({ error: 'חסר projectId' }, { status: 400 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data: projectRaw } = await db
    .from('projects')
    .select('shopify_store_domain, shopify_admin_access_token')
    .eq('id', projectId)
    .maybeSingle()

  if (!projectRaw?.shopify_store_domain || !projectRaw?.shopify_admin_access_token) {
    return NextResponse.json({ error: 'חסרים פרטי Shopify לפרויקט' }, { status: 400 })
  }

  const domain = normalizeDomain(projectRaw.shopify_store_domain as string)
  const shopifyConfig = { domain, accessToken: projectRaw.shopify_admin_access_token as string }

  const { theme, error: themeError } = await getMainTheme(shopifyConfig)
  if (themeError || !theme) {
    return NextResponse.json({ error: themeError ?? 'לא נמצאה תבנית' }, { status: 400 })
  }

  // ── Load locale translations ──────────────────────────────────────────────
  let translations: Record<string, unknown> = {}
  for (const localeFile of ['locales/he.json', 'locales/he.default.json', 'locales/en.default.json', 'locales/en.json']) {
    const { asset } = await getThemeAsset(theme.id, localeFile, shopifyConfig)
    if (asset?.value) {
      try {
        translations = JSON.parse(asset.value) as Record<string, unknown>
        break
      } catch { /* continue */ }
    }
  }

  // ── Load sections from index.json ─────────────────────────────────────────
  const { asset: indexAsset } = await getThemeAsset(theme.id, 'templates/index.json', shopifyConfig)
  const indexSections: { key: string; type: string }[] = []
  if (indexAsset?.value) {
    try {
      const tpl = JSON.parse(indexAsset.value) as {
        sections?: Record<string, { type?: string }>
        order?: string[]
      }
      const order = tpl.order ?? Object.keys(tpl.sections ?? {})
      for (const key of order) {
        const type = tpl.sections?.[key]?.type
        if (type) indexSections.push({ key, type })
      }
    } catch { /* ignore */ }
  }

  // ── Scan all section .liquid files ────────────────────────────────────────
  const { assets } = await listThemeAssets(theme.id, shopifyConfig)
  const sectionFiles = (assets ?? [])
    .map((a) => a.key)
    .filter((k) => k.startsWith('sections/') && k.endsWith('.liquid'))
    .map((k) => k.replace('sections/', '').replace('.liquid', ''))

  // Build type → label map (resolve translations)
  const typeToLabel = new Map<string, string>()
  let headerSchema: SchemaJson | null = null
  let footerSchema: SchemaJson | null = null

  for (const type of sectionFiles) {
    const { asset } = await getThemeAsset(theme.id, `sections/${type}.liquid`, shopifyConfig)
    if (!asset?.value) continue
    const rawSchema = extractSchema(asset.value)
    if (!rawSchema) continue
    // Use schema.name only if it's a plain string (not a t: translation key)
    const plainName = rawSchema.name && !rawSchema.name.startsWith('t:') ? rawSchema.name : null
    const label = plainName || filenameToLabel(type)
    typeToLabel.set(type, label)

    const schema = resolveSchemaTranslations(rawSchema, translations)
    if (['header', 'header-group'].includes(type)) headerSchema = schema
    if (['footer', 'footer-group'].includes(type)) footerSchema = schema
  }

  // ── Fetch section HTML previews ───────────────────────────────────────────
  const htmlMap: Record<string, string> = {}
  let previewsAvailable = false
  const allTypes = indexSections.map((s) => s.type) // use type (file name) for Section Rendering API
  for (let i = 0; i < allTypes.length; i += 8) {
    const batch = allTypes.slice(i, i + 8)
    const result = await fetchSectionPreviews(domain, batch)
    if (result !== null) {
      previewsAvailable = true
      Object.assign(htmlMap, result)
    }
  }

  // ── Build section list ────────────────────────────────────────────────────
  const seenTypes = new Set<string>()
  const sections: { type: string; key: string; label: string; previewHtml?: string }[] = []

  // First: sections from index.json (have live HTML)
  for (const { key, type } of indexSections) {
    if (seenTypes.has(type)) continue
    seenTypes.add(type)
    const label = typeToLabel.get(type) || filenameToLabel(type)
    const rawHtml = htmlMap[type] // keyed by type (file name) in Section Rendering API response
    const previewHtml = rawHtml
      ? rawHtml.replace(/<script[\s\S]*?<\/script>/gi, '').slice(0, 50000)
      : undefined
    sections.push({ type, key, label, previewHtml })
  }

  // Then: sections in theme but not on homepage
  for (const type of sectionFiles) {
    if (seenTypes.has(type)) continue
    seenTypes.add(type)
    const label = typeToLabel.get(type) || filenameToLabel(type)
    sections.push({ type, key: type, label })
  }

  return NextResponse.json({
    sections,
    previewsAvailable,
    storeDomain: domain,
    headerLogoPositionOptions: headerSchema
      ? getSelectOptions(headerSchema, 'logo_position')
      : [],
    footerSelectSettings: footerSchema?.settings
      ?.filter((s) => s.type === 'select' && s.options && s.options.length > 0)
      .map((s) => ({ id: s.id ?? '', label: s.label ?? '', options: s.options! })) ?? [],
  })
}
