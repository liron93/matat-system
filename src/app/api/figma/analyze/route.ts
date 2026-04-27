/**
 * POST /api/figma/analyze
 * Analyzes a Figma file and streams progress via SSE.
 *
 * SQL migration (run once in Supabase):
 *   ALTER TABLE projects ADD COLUMN IF NOT EXISTS figma_token text;
 *   ALTER TABLE projects ADD COLUMN IF NOT EXISTS figma_file_key text;
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { getSetting } from '@/app/actions/settings'
import { requireAdminResponse } from '@/lib/auth'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DesignTokens {
  colors_accent_1?: string
  colors_accent_2?: string
  colors_background_1?: string
  colors_background_2?: string
  colors_text?: string
  colors_solid_button_labels?: string
  colors_outline_button_labels?: string
  type_header_font?: string
  type_body_font?: string
  buttons_border_radius?: number
  buttons_border_width?: number
  inputs_border_radius?: number
}

export interface DetectedSection {
  figmaId: string
  figmaName: string
  shopifyType: string
  confidence: number   // 0–1
  approved: boolean
  previewUrl?: string
  texts: string[]
  hasImages: boolean
}

// ─── Known section aliases ────────────────────────────────────────────────────

const SECTION_ALIASES: [string, string[]][] = [
  ['slideshow',                 ['hero', 'slider', 'carousel', 'slideshow', 'banner slider', 'swiper', 'main banner', 'hero banner']],
  ['image-banner',              ['image banner', 'full width', 'cover', 'full-width image', 'hero image', 'banner', 'desktop images', 'top images']],
  ['featured-collection',       ['featured collection', 'featured products', 'new arrivals', 'best sellers', 'hot items', 'products highlight']],
  ['collection-list',           ['collection list', 'categories', 'shop categories', 'collection grid', 'browse categories']],
  ['rich-text',                 ['rich text', 'text block', 'about text', 'description', 'content block', 'body text', 'paragraph']],
  ['image-with-text',           ['image with text', 'text with image', 'split section', 'feature', 'side by side', 'media with text']],
  ['multi-image-with-text',     ['multi image', 'multi-image', 'gallery text', 'images with text']],
  ['collage',                   ['collage', 'mosaic', 'photo grid', 'image grid', 'gallery']],
  ['multirow',                  ['multirow', 'benefits', 'features list', 'why us', 'advantages', 'icons row']],
  ['multicolumn-info-section',  ['columns', 'three columns', 'four columns', 'info columns', 'multicolumn']],
  ['collapsible-content',       ['faq', 'accordion', 'questions', 'q&a', 'help', 'collapsible']],
  ['email-signup',              ['newsletter', 'subscribe', 'email signup', 'mailing list', 'email']],
  ['video',                     ['video', 'youtube', 'reel', 'film', 'watch']],
  ['blog-posts',                ['blog', 'articles', 'news', 'posts', 'journal', 'feed']],
  ['product-grid',              ['product grid', 'all products', 'shop all', 'catalog', 'product catalog']],
  ['service-section',           ['services', 'what we do', 'offerings', 'שירותים', 'our services']],
  ['store-locator',             ['store locator', 'find us', 'location', 'stores', 'our locations']],
  ['shop-by-category',          ['shop by category', 'browse by', 'filter by', 'shop by']],
  ['story-layout-section',      ['our story', 'about us', 'story', 'who we are', 'brand story']],
  ['logos-layout-section',      ['logos', 'brands', 'partners', 'as seen in', 'press', 'trusted by', 'instagram', 'instagram grid', 'social feed', 'social grid']],
  ['image-logo-text-section',   ['logo text', 'brand text', 'logo banner', 'logo with text']],
  ['featured-product-list',     ['product list', 'top products', 'featured products list', 'hand-picked']],
  ['coming-soon-section',       ['coming soon', 'launch', 'countdown', 'opening soon']],
  ['page',                      ['page content', 'static page', 'content page']],
  ['custom-liquid',             ['custom', 'liquid', 'code block', 'custom code']],
]

function matchSectionType(name: string): { type: string; confidence: number } {
  const n = name.toLowerCase().replace(/[_-]/g, ' ').trim()
  let best = { type: 'custom-liquid', confidence: 0.1 }

  for (const [type, aliases] of SECTION_ALIASES) {
    for (const alias of aliases) {
      if (n === alias) return { type, confidence: 1 }
      if (n.includes(alias) || alias.includes(n)) {
        const conf = Math.min(alias.length, n.length) / Math.max(alias.length, n.length)
        if (conf > best.confidence) best = { type, confidence: conf }
      }
    }
  }
  return best
}

// ─── Figma helpers ────────────────────────────────────────────────────────────

type FigmaNode = {
  id: string
  name: string
  type: string
  fills?: { type: string; color?: { r: number; g: number; b: number; a?: number }; opacity?: number }[]
  style?: { fontFamily?: string; fontSize?: number; fontWeight?: number }
  characters?: string
  children?: FigmaNode[]
  absoluteBoundingBox?: { width?: number; height?: number }
}

function parseFigmaFileKey(url: string): string | null {
  const m = url?.match(/figma\.com\/(?:file|design|proto)\/([^/?]+)/i)
  return m?.[1] ?? null
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
  else if (max === g) h = ((b - r) / d + 2) / 6
  else h = ((r - g) / d + 4) / 6
  return { h: h * 360, s, l }
}

function collectColors(node: FigmaNode, acc: string[] = []): string[] {
  for (const fill of node.fills ?? []) {
    if (fill.type === 'SOLID' && fill.color && (fill.opacity ?? 1) > 0.1) {
      acc.push(rgbToHex(fill.color.r, fill.color.g, fill.color.b))
    }
  }
  for (const child of node.children ?? []) collectColors(child, acc)
  return acc
}

function collectTexts(node: FigmaNode, acc: string[] = []): string[] {
  if (node.type === 'TEXT' && node.characters) acc.push(node.characters.slice(0, 200))
  for (const child of node.children ?? []) collectTexts(child, acc)
  return acc
}

function collectFonts(node: FigmaNode, acc: Set<string> = new Set()): Set<string> {
  if (node.style?.fontFamily) acc.add(node.style.fontFamily)
  for (const child of node.children ?? []) collectFonts(child, acc)
  return acc
}

function hasImageFills(node: FigmaNode): boolean {
  if (node.fills?.some((f) => f.type === 'IMAGE')) return true
  return (node.children ?? []).some((c) => hasImageFills(c))
}

function classifyColors(hexColors: string[]): Partial<DesignTokens> {
  if (hexColors.length === 0) return {}

  // Deduplicate
  const unique = Array.from(new Set(hexColors))
  const withHsl = unique.map((hex) => ({ hex, hsl: hexToHsl(hex) }))

  // Background = lightest
  const sorted = [...withHsl].sort((a, b) => b.hsl.l - a.hsl.l)
  const bg1 = sorted[0]?.hex
  const bg2 = sorted[1]?.hex

  // Text = darkest
  const darkest = [...withHsl].sort((a, b) => a.hsl.l - b.hsl.l)[0]?.hex

  // Primary = most saturated mid-tone
  const accent1 = [...withHsl]
    .filter((c) => c.hsl.l > 0.1 && c.hsl.l < 0.9 && c.hsl.s > 0.1)
    .sort((a, b) => b.hsl.s - a.hsl.s)[0]?.hex

  // Secondary = second most saturated
  const accent2 = [...withHsl]
    .filter((c) => c.hsl.l > 0.1 && c.hsl.l < 0.9 && c.hsl.s > 0.05 && c.hex !== accent1)
    .sort((a, b) => b.hsl.s - a.hsl.s)[0]?.hex

  return {
    ...(bg1 ? { colors_background_1: bg1 } : {}),
    ...(bg2 && bg2 !== bg1 ? { colors_background_2: bg2 } : {}),
    ...(darkest && darkest !== bg1 ? { colors_text: darkest } : {}),
    ...(accent1 ? { colors_accent_1: accent1 } : {}),
    ...(accent2 ? { colors_accent_2: accent2 } : {}),
  }
}

function toShopifyFont(fontFamily: string): string {
  return fontFamily.toLowerCase().replace(/\s+/g, '_') + '_n4'
}

async function fetchFigmaPreviews(
  fileKey: string,
  nodeIds: string[],
  token: string,
  scale = 0.5
): Promise<Record<string, string>> {
  if (nodeIds.length === 0) return {}
  try {
    const url = `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(nodeIds.join(','))}&format=png&scale=${scale}`
    const res = await fetch(url, { headers: { 'X-Figma-Token': token }, cache: 'no-store' })
    if (!res.ok) return {}
    const json = await res.json() as { images?: Record<string, string> }
    return json.images ?? {}
  } catch {
    return {}
  }
}

// ─── Main handler ─────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  const { projectId } = await request.json() as { projectId?: string }
  if (!projectId) {
    return new Response(`data: ${JSON.stringify({ type: 'error', message: 'חסר projectId' })}\n\n`, {
      headers: { 'Content-Type': 'text/event-stream' },
    })
  }

  const encoder = new TextEncoder()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let ctrl!: ReadableStreamDefaultController<any>
  const stream = new ReadableStream({ start(c) { ctrl = c } })

  function send(event: object) {
    ctrl.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
  }

  ;(async () => {
    try {
      // ── Load credentials ──────────────────────────────────────────────────
      send({ type: 'step', id: 'connect', label: 'מתחבר ל-Figma', status: 'loading' })

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = createAdminClient() as any
      const [{ data: proj }, { data: design }] = await Promise.all([
        db.from('projects').select('figma_token, figma_file_key').eq('id', projectId).maybeSingle(),
        db.from('figma_designs').select('figma_url').eq('project_id', projectId).maybeSingle(),
      ])

      const token: string =
        proj?.figma_token ||
        (await getSetting('figma_access_token')) ||
        process.env.FIGMA_ACCESS_TOKEN ||
        ''

      const fileKey: string =
        proj?.figma_file_key ||
        parseFigmaFileKey(design?.figma_url ?? '') ||
        ''

      if (!token || !fileKey) {
        send({ type: 'step', id: 'connect', label: 'מתחבר ל-Figma', status: 'error', detail: 'חסר token או file key' })
        send({ type: 'error', message: 'הגדירו Figma Access Token בהגדרות המערכת ו-URL לפרויקט.' })
        return
      }

      // ── Fetch file structure ──────────────────────────────────────────────
      const fileRes = await fetch(`https://api.figma.com/v1/files/${fileKey}?depth=5`, {
        headers: { 'X-Figma-Token': token },
        cache: 'no-store',
        signal: AbortSignal.timeout(30_000),
      })

      if (!fileRes.ok) {
        send({ type: 'step', id: 'connect', label: 'מתחבר ל-Figma', status: 'error', detail: `שגיאה ${fileRes.status}` })
        send({ type: 'error', message: `Figma API שגיאה ${fileRes.status} — ודאו שה-token תקין והקובץ משותף.` })
        return
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const fileData = await fileRes.json() as { document: FigmaNode; name: string }
      send({ type: 'step', id: 'connect', label: `מחובר לקובץ: ${fileData.name}`, status: 'ok' })

      // ── Extract design tokens ─────────────────────────────────────────────
      send({ type: 'step', id: 'tokens', label: 'שולף צבעים ופונטים', status: 'loading' })

      const allColors = collectColors(fileData.document)
      const colorTokens = classifyColors(allColors)

      const allFonts = collectFonts(fileData.document)
      const fontList = Array.from(allFonts)
      const headerFont = fontList[0] ? toShopifyFont(fontList[0]) : undefined
      const bodyFont = fontList[1] ? toShopifyFont(fontList[1]) : headerFont

      const designTokens: DesignTokens = {
        ...colorTokens,
        ...(headerFont ? { type_header_font: headerFont } : {}),
        ...(bodyFont ? { type_body_font: bodyFont } : {}),
        buttons_border_radius: 4,
        inputs_border_radius: 4,
      }

      send({ type: 'step', id: 'tokens', label: 'צבעים ופונטים נשלפו', status: 'ok' })
      send({ type: 'tokens', data: designTokens })

      // ── Detect sections ───────────────────────────────────────────────────
      send({ type: 'step', id: 'sections', label: 'מזהה סקשנים', status: 'loading' })

      // Figma REST API returns pages as type CANVAS (not PAGE)
      const pages = (fileData.document.children ?? []).filter((n) =>
        n.type === 'PAGE' || n.type === 'CANVAS'
      )
      send({ type: 'log', message: `דפים שנמצאו: ${pages.map((p) => p.name).join(', ') || 'אין'}` })

      // Pick the best page: prefer names that suggest a homepage/desktop design
      // Fallback: the page with the most FRAME children (most content)
      const scorePage = (p: FigmaNode) => {
        let score = 0
        if (/home|desktop|website|main|design|landing|עמוד.?בית|אתר/i.test(p.name)) score += 10
        score += (p.children ?? []).filter((n) => n.type === 'FRAME').length
        return score
      }
      const mainPage = pages.slice().sort((a, b) => scorePage(b) - scorePage(a))[0]
      send({ type: 'log', message: `עמוד ראשי: ${mainPage?.name ?? 'לא נמצא'}` })

      // Recursively unwrap single wrapper frames until we reach the actual sections
      // "home page" → children → sections
      const isSectionCandidate = (n: FigmaNode) =>
        ['FRAME', 'COMPONENT', 'GROUP', 'SECTION', 'INSTANCE'].includes(n.type)

      const unwrapToSections = (nodes: FigmaNode[], depth = 0): FigmaNode[] => {
        if (depth > 4) return nodes
        const frames = nodes.filter(isSectionCandidate)
        if (frames.length === 0) return nodes

        // If there is ONE frame that looks like a page wrapper, drill into it
        if (frames.length === 1) {
          const inner = (frames[0].children ?? []).filter(isSectionCandidate)
          if (inner.length >= 2) {
            send({ type: 'log', message: `עטיפה יחידה: "${frames[0].name}" → ${inner.length} ילדים` })
            return unwrapToSections(inner, depth + 1)
          }
        }

        // If frames look like page-level wrappers (name = "home page", "desktop" etc.) drill into them
        const wrappers = frames.filter((f) =>
          /home.?page|desktop|mobile|1440|1280|1920|375|768|website|main|design/i.test(f.name)
        )
        if (wrappers.length >= 1) {
          const inner: FigmaNode[] = []
          for (const w of wrappers.slice(0, 1)) { // use desktop only (first match)
            inner.push(...(w.children ?? []).filter(isSectionCandidate))
          }
          if (inner.length >= 2) {
            send({ type: 'log', message: `עטיפת דף: "${wrappers[0].name}" → ${inner.length} ילדים` })
            return inner
          }
        }

        return frames
      }

      const rawChildren = mainPage?.children ?? []
      send({ type: 'log', message: `ילדים ישירים של הדף: ${rawChildren.length} — ${rawChildren.slice(0,5).map(n=>n.name).join(', ')}` })
      const frames = unwrapToSections(rawChildren)

      send({ type: 'log', message: `פריימים לפני סינון: ${frames.length} — ${frames.map((f) => f.name).slice(0, 8).join(', ')}` })

      // Filter out clearly non-section elements
      const sectionFrames = frames.filter((f) => {
        const h = f.absoluteBoundingBox?.height ?? 999
        if (h < 40) return false  // tiny element
        if (/^(cursor|tooltip|overlay|popup|modal|icon set|icons|badge|tag|social$)/i.test(f.name)) return false
        return true
      })

      send({ type: 'log', message: `אחרי סינון: ${sectionFrames.length} סקשנים` })

      // If still 0 — just use all frames unfiltered so we show something
      const finalFrames = sectionFrames.length > 0 ? sectionFrames : frames

      const sections: DetectedSection[] = finalFrames.map((frame) => {
        const { type, confidence } = matchSectionType(frame.name)
        const texts = collectTexts(frame)
        return {
          figmaId: frame.id,
          figmaName: frame.name,
          shopifyType: type,
          confidence,
          approved: confidence >= 0.25,  // approve most matches
          texts: texts.slice(0, 5),
          hasImages: hasImageFills(frame),
        }
      })

      if (sections.length === 0) {
        send({ type: 'step', id: 'sections', label: 'לא נמצאו סקשנים — בדקו את מבנה הקובץ', status: 'error' })
      } else {
        send({
          type: 'step',
          id: 'sections',
          label: `נמצאו ${sections.length} סקשנים`,
          status: 'ok',
        })
      }

      // ── Detect logo position ──────────────────────────────────────────────
      let logoPosition = 'top-left'
      const headerFrame = frames.find((f) => /header|nav|navbar/i.test(f.name))
      if (headerFrame) {
        const logoNode = (headerFrame.children ?? []).find((n) => /logo/i.test(n.name))
        if (logoNode?.absoluteBoundingBox && headerFrame.absoluteBoundingBox) {
          const frameW = headerFrame.absoluteBoundingBox.width ?? 1440
          const logoX = (logoNode.absoluteBoundingBox as { x?: number }).x ?? 0
          const pct = logoX / frameW
          logoPosition = pct < 0.35 ? 'top-left' : pct > 0.65 ? 'top-right' : 'top-center'
        }
      }

      // ── Detect footer type ────────────────────────────────────────────────
      const footerFrame = frames.find((f) => /footer/i.test(f.name))
      const footerType = footerFrame
        ? (/vibez|two|2/i.test(footerFrame.name) ? 'vibez-footer' : 'footer-two')
        : 'footer-two'

      // ── Fetch preview images ──────────────────────────────────────────────
      send({ type: 'step', id: 'images', label: 'שולף תמונות מקדימות', status: 'loading' })

      const previewIds = sections.slice(0, 12).map((s) => s.figmaId)
      const previews = await fetchFigmaPreviews(fileKey, previewIds, token, 0.4)
      for (const sec of sections) {
        if (previews[sec.figmaId]) sec.previewUrl = previews[sec.figmaId]
      }

      send({ type: 'step', id: 'images', label: 'תמונות מקדימות נשלפו', status: 'ok' })

      // ── Save analysis to DB ───────────────────────────────────────────────
      const analysisPayload = { designTokens, detectedSections: sections, logoPosition, footerType }
      await db
        .from('figma_designs')
        .upsert({
          project_id: projectId,
          figma_url: design?.figma_url ?? null,
          sections: [],
          notes: null,
          pages: [],
          settings: { analysis: analysisPayload },
          updated_at: new Date().toISOString(),
        }, { onConflict: 'project_id' })

      // ── Final result ──────────────────────────────────────────────────────
      send({ type: 'sections', data: sections })
      send({ type: 'done', logoPosition, footerType, designTokens })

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
