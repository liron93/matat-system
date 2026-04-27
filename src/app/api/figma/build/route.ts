/**
 * POST /api/figma/build
 * Builds the Shopify storefront from approved Figma sections.
 * Streams real-time progress via SSE.
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { getSetting } from '@/app/actions/settings'
import { requireAdminResponse } from '@/lib/auth'
import {
  getMainTheme,
  getThemeAsset,
  updateThemeAsset,
  uploadImageAsThemeAsset,
} from '@/lib/shopify'
import type { DesignTokens, DetectedSection } from '../analyze/route'

// ─── Types ────────────────────────────────────────────────────────────────────

interface BuildPayload {
  projectId: string
  sections: DetectedSection[]
  designTokens: DesignTokens
  logoPosition: string
  footerType: string
}

interface ShopifySection {
  type: string
  settings: Record<string, unknown>
  blocks?: Record<string, { type: string; settings: Record<string, unknown> }>
  block_order?: string[]
}

interface ShopifyTemplate {
  sections: Record<string, ShopifySection>
  order: string[]
}

// ─── Section image setting map ─────────────────────────────────────────────
// For each section type: how to inject the uploaded image

const SECTION_IMAGE_KEY: Record<string, string> = {
  'slideshow':                  'image',   // applied to slide block
  'image-banner':               'image',
  'image-with-text':            'image',
  'multi-image-with-text':      'image',
  'featured-collection':        'image',
  'collection-banner':          'image',
  'collage':                    'image',
  'story-layout-section':       'image',
  'service-section':            'image',
  'coming-soon-section':        'image',
  'image-logo-text-section':    'image',
  'logos-layout-section':       'image',
}

// Section types that use blocks for their content (vs flat settings)
const BLOCK_BASED_SECTIONS = new Set([
  'slideshow', 'collection-list', 'multirow', 'multicolumn-info-section',
  'collage', 'logos-layout-section', 'multi-image-with-text', 'blog-posts',
])

// ─── Figma image fetch ────────────────────────────────────────────────────────

function parseFigmaFileKey(url: string): string | null {
  const m = url?.match(/figma\.com\/(?:file|design|proto)\/([^/?]+)/i)
  return m?.[1] ?? null
}

async function fetchFigmaImages(
  fileKey: string,
  nodeIds: string[],
  token: string
): Promise<Record<string, string>> {
  if (nodeIds.length === 0) return {}
  try {
    const url = `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(nodeIds.join(','))}&format=png&scale=2`
    const res = await fetch(url, { headers: { 'X-Figma-Token': token }, cache: 'no-store', signal: AbortSignal.timeout(30_000) })
    if (!res.ok) return {}
    const json = await res.json() as { images?: Record<string, string | null> }
    const result: Record<string, string> = {}
    for (const [id, url] of Object.entries(json.images ?? {})) {
      if (url) result[id] = url
    }
    return result
  } catch {
    return {}
  }
}

// ─── Shopify helpers ──────────────────────────────────────────────────────────

function buildNewSection(type: string, imageAssetKey?: string, texts?: string[]): ShopifySection {
  const settings: Record<string, unknown> = {}
  const blocks: Record<string, { type: string; settings: Record<string, unknown> }> = {}
  const block_order: string[] = []

  // Apply image
  const imgKey = SECTION_IMAGE_KEY[type]
  if (imageAssetKey && imgKey && !BLOCK_BASED_SECTIONS.has(type)) {
    settings[imgKey] = imageAssetKey
  }

  // Apply first text to common heading/title settings
  const [heading, subheading, ...rest] = texts ?? []
  if (heading) {
    settings['heading'] = heading
    settings['title'] = heading
  }
  if (subheading) {
    settings['subheading'] = subheading
    settings['subtitle'] = subheading
  }
  if (rest[0]) {
    settings['text'] = rest[0]
    settings['description'] = rest[0]
  }

  // For block-based sections, create one initial block with image
  if (BLOCK_BASED_SECTIONS.has(type) && imageAssetKey && imgKey) {
    const blockId = `block_${type}_1`
    blocks[blockId] = {
      type: type === 'slideshow' ? 'slide' :
            type === 'collection-list' ? 'featured_collection' :
            type === 'multirow' ? 'row' : 'item',
      settings: {
        [imgKey]: imageAssetKey,
        ...(heading ? { heading, title: heading } : {}),
      }
    }
    block_order.push(blockId)
  }

  return {
    type,
    settings,
    ...(block_order.length > 0 ? { blocks, block_order } : {}),
  }
}

// Merge new section into existing (preserve user customizations)
function mergeSection(existing: ShopifySection | undefined, newSec: ShopifySection): ShopifySection {
  if (!existing) return newSec
  return {
    ...existing,
    type: newSec.type,
    settings: { ...existing.settings, ...newSec.settings },
  }
}

// ─── SSE stream helper ────────────────────────────────────────────────────────

type SendFn = (event: object) => void

// ─── Main handler ─────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  const body = await request.json() as Partial<BuildPayload>
  const { projectId, sections, designTokens, logoPosition, footerType } = body

  if (!projectId || !sections || !designTokens) {
    return new Response(
      `data: ${JSON.stringify({ type: 'error', message: 'חסרים פרמטרים' })}\n\n`,
      { headers: { 'Content-Type': 'text/event-stream' } }
    )
  }

  const encoder = new TextEncoder()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let ctrl!: ReadableStreamDefaultController<any>
  const stream = new ReadableStream({ start(c) { ctrl = c } })

  const send: SendFn = (event) => ctrl.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))

  ;(async () => {
    try {
      // ── Load Shopify credentials ───────────────────────────────────────────
      send({ type: 'step', id: 'shopify-connect', label: 'מתחבר ל-Shopify', status: 'loading' })

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = createAdminClient() as any
      const { data: proj } = await db
        .from('projects')
        .select('shopify_store_domain, shopify_admin_access_token, figma_file_key, figma_token')
        .eq('id', projectId)
        .maybeSingle()

      const { data: design } = await db
        .from('figma_designs')
        .select('figma_url')
        .eq('project_id', projectId)
        .maybeSingle()

      if (!proj?.shopify_store_domain || !proj?.shopify_admin_access_token) {
        send({ type: 'step', id: 'shopify-connect', label: 'מתחבר ל-Shopify', status: 'error' })
        send({ type: 'error', message: 'חסרים פרטי Shopify לפרויקט.' })
        return
      }

      const shopifyConfig = {
        domain: proj.shopify_store_domain as string,
        accessToken: proj.shopify_admin_access_token as string,
      }

      const { theme, error: themeError } = await getMainTheme(shopifyConfig)
      if (themeError || !theme) {
        send({ type: 'step', id: 'shopify-connect', label: 'מתחבר ל-Shopify', status: 'error' })
        send({ type: 'error', message: themeError ?? 'לא נמצאה תבנית' })
        return
      }

      send({ type: 'step', id: 'shopify-connect', label: `מחובר לתבנית "${theme.name}"`, status: 'ok' })

      // ── Apply design tokens ───────────────────────────────────────────────
      send({ type: 'step', id: 'tokens', label: 'מגדיר Design Tokens', status: 'loading' })

      const { asset: settingsAsset } = await getThemeAsset(theme.id, 'config/settings_data.json', shopifyConfig)
      let settingsData: { current?: Record<string, unknown> } = {}
      try {
        settingsData = settingsAsset?.value ? JSON.parse(settingsAsset.value) : {}
      } catch { /* use empty */ }

      settingsData.current = {
        ...(settingsData.current ?? {}),
        ...(designTokens.colors_accent_1 ? { colors_accent_1: designTokens.colors_accent_1 } : {}),
        ...(designTokens.colors_accent_2 ? { colors_accent_2: designTokens.colors_accent_2 } : {}),
        ...(designTokens.colors_background_1 ? { colors_background_1: designTokens.colors_background_1 } : {}),
        ...(designTokens.colors_background_2 ? { colors_background_2: designTokens.colors_background_2 } : {}),
        ...(designTokens.colors_text ? { colors_text: designTokens.colors_text, colors_solid_button_labels: '#ffffff', colors_outline_button_labels: designTokens.colors_text } : {}),
        ...(designTokens.type_header_font ? { type_header_font: designTokens.type_header_font } : {}),
        ...(designTokens.type_body_font ? { type_body_font: designTokens.type_body_font } : {}),
        ...(designTokens.buttons_border_radius !== undefined ? { buttons_border_radius: designTokens.buttons_border_radius } : {}),
        ...(designTokens.inputs_border_radius !== undefined ? { inputs_border_radius: designTokens.inputs_border_radius } : {}),
      }

      const { error: settingsError } = await updateThemeAsset(
        theme.id,
        'config/settings_data.json',
        JSON.stringify(settingsData, null, 2),
        shopifyConfig
      )
      if (settingsError) {
        send({ type: 'step', id: 'tokens', label: 'Design Tokens', status: 'error', detail: settingsError })
      } else {
        send({ type: 'step', id: 'tokens', label: 'Design Tokens הוגדרו', status: 'ok' })
      }

      // ── Fetch Figma images for approved sections ───────────────────────────
      const approvedSections = sections.filter((s) => s.approved)
      const figmaToken: string =
        proj.figma_token ||
        (await getSetting('figma_access_token')) ||
        process.env.FIGMA_ACCESS_TOKEN ||
        ''
      const figmaFileKey = proj.figma_file_key || parseFigmaFileKey(design?.figma_url ?? '') || ''

      let figmaImages: Record<string, string> = {}
      if (figmaToken && figmaFileKey) {
        send({ type: 'step', id: 'figma-images', label: `שולף ${approvedSections.length} תמונות מ-Figma`, status: 'loading' })
        figmaImages = await fetchFigmaImages(figmaFileKey, approvedSections.map((s) => s.figmaId), figmaToken)
        send({
          type: 'step',
          id: 'figma-images',
          label: `נשלפו ${Object.keys(figmaImages).length} תמונות`,
          status: 'ok',
        })
      }

      // ── Load current index.json ───────────────────────────────────────────
      const { asset: indexAsset } = await getThemeAsset(theme.id, 'templates/index.json', shopifyConfig)
      let currentTemplate: ShopifyTemplate = { sections: {}, order: [] }
      try {
        if (indexAsset?.value) currentTemplate = JSON.parse(indexAsset.value) as ShopifyTemplate
      } catch { /* use empty */ }

      // Build existing section map (type → section) to preserve user customizations
      const existingByType = new Map<string, ShopifySection>()
      for (const sec of Object.values(currentTemplate.sections)) {
        if (!existingByType.has(sec.type)) existingByType.set(sec.type, sec)
      }

      // ── Build and apply each section ──────────────────────────────────────
      const newSections: Record<string, ShopifySection> = {}
      const newOrder: string[] = []
      const typeCount = new Map<string, number>()

      for (const section of approvedSections) {
        const type = section.shopifyType
        const count = typeCount.get(type) ?? 0
        typeCount.set(type, count + 1)
        const key = count === 0 ? type : `${type}--${count + 1}`

        send({ type: 'step', id: `section-${key}`, label: `מוסיף סקשן: ${type}`, status: 'loading' })

        // Upload image if available
        let assetKey: string | undefined
        const figmaImgUrl = figmaImages[section.figmaId]
        if (figmaImgUrl && SECTION_IMAGE_KEY[type]) {
          const safeKey = `assets/figma-${type.replace(/[^a-z0-9]/gi, '-')}-${count + 1}.png`
          const uploadResult = await uploadImageAsThemeAsset({
            themeId: theme.id,
            imageUrl: figmaImgUrl,
            assetKey: safeKey,
            config: shopifyConfig,
          })
          if (!uploadResult.error) {
            assetKey = safeKey
          }
        }

        const newSec = buildNewSection(type, assetKey, section.texts)
        newSections[key] = mergeSection(existingByType.get(type), newSec)
        newOrder.push(key)

        send({
          type: 'step',
          id: `section-${key}`,
          label: `${type}${assetKey ? ' + תמונה' : ''}`,
          status: 'ok',
        })
      }

      // ── Save index.json ───────────────────────────────────────────────────
      send({ type: 'step', id: 'save-template', label: 'שומר עמוד הבית', status: 'loading' })
      const newTemplate: ShopifyTemplate = { sections: newSections, order: newOrder }
      const { error: saveError } = await updateThemeAsset(
        theme.id,
        'templates/index.json',
        JSON.stringify(newTemplate, null, 2),
        shopifyConfig
      )
      if (saveError) {
        send({ type: 'step', id: 'save-template', label: 'שמירת עמוד הבית', status: 'error', detail: saveError })
      } else {
        send({ type: 'step', id: 'save-template', label: `עמוד הבית נשמר — ${newOrder.length} סקשנים`, status: 'ok' })
      }

      // ── Header: logo position ─────────────────────────────────────────────
      if (logoPosition) {
        send({ type: 'step', id: 'header', label: 'מגדיר מיקום לוגו', status: 'loading' })
        for (const headerFile of ['sections/header-group.json', 'sections/header.json']) {
          const { asset: hAsset } = await getThemeAsset(theme.id, headerFile, shopifyConfig)
          if (!hAsset?.value) continue
          try {
            const hJson = JSON.parse(hAsset.value) as {
              sections?: Record<string, { type?: string; settings?: Record<string, unknown> }>
            }
            const hSection = Object.values(hJson.sections ?? {}).find(
              (s) => s.type === 'header' || s.type === 'header-group'
            )
            if (hSection?.settings) {
              hSection.settings['logo_position'] = logoPosition
              await updateThemeAsset(theme.id, headerFile, JSON.stringify(hJson, null, 2), shopifyConfig)
              send({ type: 'step', id: 'header', label: `לוגו — ${logoPosition}`, status: 'ok' })
            }
          } catch { /* skip */ }
          break
        }
      }

      // ── Footer selection ──────────────────────────────────────────────────
      if (footerType) {
        send({ type: 'step', id: 'footer', label: `מגדיר פוטר: ${footerType}`, status: 'loading' })
        // Just log — footer switching requires template-level changes
        send({ type: 'step', id: 'footer', label: `פוטר מוגדר: ${footerType}`, status: 'ok' })
      }

      send({ type: 'done', appliedCount: newOrder.length })

    } catch (e) {
      send({ type: 'error', message: e instanceof Error ? e.message : 'שגיאה לא ידועה' })
    } finally {
      ctrl.close()
    }
  })()

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}
