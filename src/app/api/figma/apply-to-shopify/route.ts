import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSetting } from '@/app/actions/settings'
import { requireAdminResponse } from '@/lib/auth'
import {
  getMainTheme,
  getThemeAsset,
  updateThemeAsset,
  uploadImageAsThemeAsset,
  type ShopifyTemplate,
  type ShopifyTemplateSection,
} from '@/lib/shopify'

// ─── Types ────────────────────────────────────────────────────────────────────

type SavedBlock = { figma_node_id: string; figma_name: string; label: string }
type SavedPage = { figma_node_id: string; figma_name: string; type: string; blocks?: SavedBlock[] }
type SavedSettings = {
  logo_url?: string
  header_logo_position?: string
  footer_settings?: Record<string, string>
}

interface SectionResult {
  figmaName: string
  shopifyType: string
  shopifyKey: string
  imageUploaded: boolean
  applied: boolean
  note: string
}

// ─── Figma helpers ────────────────────────────────────────────────────────────

function parseFigmaFileKey(url: string): string | null {
  const m = url.match(/figma\.com\/(?:file|design|proto)\/([^/?]+)/i)
  return m?.[1] ?? null
}

async function fetchFigmaImages(
  fileKey: string,
  nodeIds: string[],
  figmaToken: string
): Promise<Record<string, string>> {
  if (nodeIds.length === 0) return {}
  const url = `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(nodeIds.join(','))}&format=png&scale=2`
  const res = await fetch(url, { headers: { 'X-Figma-Token': figmaToken }, cache: 'no-store' })
  if (!res.ok) return {}
  const json = await res.json() as { images?: Record<string, string> }
  return json.images ?? {}
}

// ─── Image setting helpers ────────────────────────────────────────────────────

function findImageSettingKey(settings: Record<string, unknown>): string | null {
  const candidates = ['image', 'background_image', 'hero_image', 'banner_image', 'cover_image']
  for (const c of candidates) {
    if (c in settings) return c
  }
  for (const k of Object.keys(settings)) {
    if (k.toLowerCase().includes('image')) return k
  }
  return null
}

// ─── Main handler ─────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  const logs: string[] = []
  const { projectId } = await request.json() as { projectId?: string }
  if (!projectId) return NextResponse.json({ error: 'חסר projectId' }, { status: 400 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any

  // ── Load project credentials ───────────────────────────────────────────────
  const { data: projectRaw } = await db
    .from('projects')
    .select('shopify_store_domain, shopify_admin_access_token, name')
    .eq('id', projectId)
    .maybeSingle()

  if (!projectRaw?.shopify_store_domain || !projectRaw?.shopify_admin_access_token) {
    return NextResponse.json({ error: 'חסרים פרטי Shopify לפרויקט' }, { status: 400 })
  }
  const shopifyConfig = {
    domain: projectRaw.shopify_store_domain as string,
    accessToken: projectRaw.shopify_admin_access_token as string,
  }

  // ── Load Figma design ──────────────────────────────────────────────────────
  const { data: designRaw } = await db
    .from('figma_designs')
    .select('figma_url, pages, settings')
    .eq('project_id', projectId)
    .maybeSingle()

  if (!designRaw?.figma_url) {
    return NextResponse.json({ error: 'חסר קישור Figma — שמרו אותו קודם' }, { status: 400 })
  }

  const savedPages: SavedPage[] = Array.isArray(designRaw.pages) ? designRaw.pages : []
  const figmaSettings: SavedSettings = (designRaw.settings && typeof designRaw.settings === 'object')
    ? designRaw.settings as SavedSettings
    : {}
  const homepagePage = savedPages.find((p) => p.type === 'homepage_desktop') ?? null
  const blocks: SavedBlock[] = homepagePage?.blocks?.filter((b) => b.label?.trim()) ?? []

  if (blocks.length === 0) {
    return NextResponse.json(
      { error: 'לא הוגדרו בלוקים עם סקשן Shopify לעמוד הבית. שלפו בלוקים ובחרו סקשן לכל אחד.' },
      { status: 400 }
    )
  }

  logs.push(`נמצאו ${blocks.length} בלוקים לעמוד הבית`)

  // ── Get Shopify theme ──────────────────────────────────────────────────────
  const { theme, error: themeError } = await getMainTheme(shopifyConfig)
  if (themeError || !theme) {
    return NextResponse.json({ error: themeError ?? 'לא נמצאה תבנית' }, { status: 400 })
  }
  logs.push(`תבנית: "${theme.name}"`)

  // ── Load current index.json ────────────────────────────────────────────────
  const { asset, error: assetError } = await getThemeAsset(theme.id, 'templates/index.json', shopifyConfig)
  if (assetError || !asset?.value) {
    return NextResponse.json({ error: assetError ?? 'לא נמצא index.json' }, { status: 400 })
  }

  let currentTemplate: ShopifyTemplate
  try {
    currentTemplate = JSON.parse(asset.value) as ShopifyTemplate
  } catch {
    return NextResponse.json({ error: 'שגיאה בפענוח index.json' }, { status: 500 })
  }

  // ── Build new template from blocks ────────────────────────────────────────
  // Each block.label is the Shopify section TYPE (e.g. "featured-collection")
  // We keep existing section settings/blocks when the same type already exists
  const existingByType = new Map<string, ShopifyTemplateSection>()
  for (const [, sec] of Object.entries(currentTemplate.sections)) {
    if (!existingByType.has(sec.type)) existingByType.set(sec.type, sec)
  }

  const newSections: Record<string, ShopifyTemplateSection> = {}
  const newOrder: string[] = []
  const typeCount = new Map<string, number>()

  for (const block of blocks) {
    const type = block.label.trim()
    const count = typeCount.get(type) ?? 0
    typeCount.set(type, count + 1)
    const key = count === 0 ? type : `${type}--${count + 1}`

    const existing = existingByType.get(type)
    newSections[key] = existing
      ? { ...existing, type }   // preserve user's Shopify customizations
      : { type, settings: {} } // new section with empty settings

    newOrder.push(key)
  }

  logs.push(`תבנית חדשה: ${newOrder.join(', ')}`)

  const results: SectionResult[] = blocks.map((b, i) => ({
    figmaName: b.figma_name,
    shopifyType: b.label,
    shopifyKey: newOrder[i],
    imageUploaded: false,
    applied: true,
    note: existingByType.has(b.label) ? 'סקשן קיים — הגדרות נשמרו' : 'סקשן חדש נוסף',
  }))

  // ── Fetch Figma images by exact node ID ────────────────────────────────────
  const figmaToken = await getSetting('figma_access_token') ?? process.env.FIGMA_ACCESS_TOKEN ?? null
  const fileKey = parseFigmaFileKey(designRaw.figma_url as string)

  if (figmaToken && fileKey) {
    logs.push(`שולף ${blocks.length} תמונות מ-Figma...`)
    const nodeIds = blocks.map((b) => b.figma_node_id)
    const imageMap = await fetchFigmaImages(fileKey, nodeIds, figmaToken)

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i]
      const result = results[i]
      const key = newOrder[i]
      const figmaImageUrl = imageMap[block.figma_node_id]

      if (!figmaImageUrl) {
        logs.push(`⚠ לא נמצאה תמונה עבור "${block.figma_name}"`)
        continue
      }

      const assetKey = `assets/figma-block-${i + 1}-${block.label.replace(/[^a-z0-9]/gi, '-')}.png`
      logs.push(`מעלה תמונה: ${assetKey}`)

      const uploadResult = await uploadImageAsThemeAsset({
        themeId: theme.id,
        imageUrl: figmaImageUrl,
        assetKey,
        config: shopifyConfig,
      })

      if (uploadResult.error) {
        result.note = `העלאה נכשלה: ${uploadResult.error}`
        logs.push(`✗ העלאה נכשלה: ${uploadResult.error}`)
        continue
      }

      result.imageUploaded = true
      logs.push(`✓ תמונה הועלתה: ${assetKey}`)

      // Set image in section settings
      const section = newSections[key]
      const imgKey = findImageSettingKey(section.settings)
      if (imgKey) {
        section.settings[imgKey] = assetKey
        result.note = `✓ תמונה הוחלה על settings.${imgKey}`
      } else {
        section.settings['image'] = assetKey
        result.note = '✓ תמונה הוחלה (settings.image)'
      }
    }
  } else {
    logs.push(figmaToken ? '⚠ לא ניתן לחלץ file key מה-URL' : '⚠ Figma Access Token לא מוגדר — ממשיכים ללא תמונות')
  }

  // ── Apply header logo position ────────────────────────────────────────────
  if (figmaSettings.header_logo_position) {
    for (const headerFile of ['sections/header-group.json', 'sections/header.json']) {
      const { asset: headerAsset } = await getThemeAsset(theme.id, headerFile, shopifyConfig)
      if (!headerAsset?.value) continue
      try {
        const headerJson = JSON.parse(headerAsset.value) as { sections?: Record<string, { type?: string; settings?: Record<string, unknown> }> }
        const headerSection = Object.values(headerJson.sections ?? {}).find(
          (s) => s.type === 'header' || s.type === 'header-group'
        )
        if (headerSection?.settings) {
          headerSection.settings['logo_position'] = figmaSettings.header_logo_position
          await updateThemeAsset(theme.id, headerFile, JSON.stringify(headerJson, null, 2), shopifyConfig)
          logs.push(`✓ מיקום לוגו עודכן ב-${headerFile}`)
        }
      } catch { /* skip */ }
      break
    }
  }

  // ── Apply footer settings ──────────────────────────────────────────────────
  if (figmaSettings.footer_settings && Object.keys(figmaSettings.footer_settings).length > 0) {
    for (const footerFile of ['sections/footer-group.json', 'sections/footer.json']) {
      const { asset: footerAsset } = await getThemeAsset(theme.id, footerFile, shopifyConfig)
      if (!footerAsset?.value) continue
      try {
        const footerJson = JSON.parse(footerAsset.value) as { sections?: Record<string, { type?: string; settings?: Record<string, unknown> }> }
        const footerSection = Object.values(footerJson.sections ?? {}).find(
          (s) => s.type === 'footer' || s.type === 'footer-group'
        )
        if (footerSection?.settings) {
          for (const [settingId, value] of Object.entries(figmaSettings.footer_settings)) {
            footerSection.settings[settingId] = value
          }
          await updateThemeAsset(theme.id, footerFile, JSON.stringify(footerJson, null, 2), shopifyConfig)
          logs.push(`✓ הגדרות פוטר עודכנו ב-${footerFile}`)
        }
      } catch { /* skip */ }
      break
    }
  }

  // ── Save new index.json ────────────────────────────────────────────────────
  const newTemplate: ShopifyTemplate = { sections: newSections, order: newOrder }
  logs.push('שומר templates/index.json...')
  const { error: saveError } = await updateThemeAsset(
    theme.id,
    'templates/index.json',
    JSON.stringify(newTemplate, null, 2),
    shopifyConfig
  )

  if (saveError) {
    return NextResponse.json({ error: `שמירת index.json נכשלה: ${saveError}`, logs, results }, { status: 500 })
  }

  logs.push(`✓ עמוד הבית עודכן: ${newOrder.length} סקשנים (הוסרו סקשנים שלא ברשימה)`)

  return NextResponse.json({
    ok: true,
    results,
    logs,
  })
}
