import Anthropic from '@anthropic-ai/sdk'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSetting } from '@/app/actions/settings'
import { requireAdminResponse } from '@/lib/auth'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

type FigmaNode = {
  id: string
  name?: string
  type?: string
  absoluteBoundingBox?: { width?: number; height?: number }
  children?: FigmaNode[]
}

type SectionNodeMatch = {
  section: string
  node: FigmaNode
  width: number | null
  height: number | null
}

function normalizeSectionName(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}


function parseFigmaFileKey(url: string): string | null {
  const m = url.match(/figma\.com\/(?:file|design|proto)\/([^/?]+)/i)
  return m?.[1] ?? null
}

function parseFigmaNodeId(url: string): string | null {
  try {
    const u = new URL(url)
    const nodeId = u.searchParams.get('node-id') ?? u.searchParams.get('node_id')
    return nodeId ? decodeURIComponent(nodeId) : null
  } catch {
    return null
  }
}

function flattenNodes(node: FigmaNode, acc: FigmaNode[] = []): FigmaNode[] {
  acc.push(node)
  for (const child of node.children ?? []) flattenNodes(child, acc)
  return acc
}

function pickSectionNode(all: FigmaNode[], section: string): FigmaNode | null {
  const normalized = normalizeSectionName(section)
  const exact = all.find((n) => normalizeSectionName(n.name ?? '') === normalized)
  if (exact) return exact

  const includes = all.find((n) => {
    const nodeName = normalizeSectionName(n.name ?? '')
    return nodeName.includes(normalized) || normalized.includes(nodeName)
  })
  return includes ?? null
}

function summarizeFigmaLayout(node: FigmaNode, sections: string[]) {
  const all = flattenNodes(node)
  const sectionHints = sections
    .map((section) => {
      const normalized = normalizeSectionName(section)
      const match = all.find((n) =>
        normalizeSectionName(n.name ?? '').includes(normalized)
      )
      if (!match?.absoluteBoundingBox) return null
      const width = Math.round(match.absoluteBoundingBox.width ?? 0)
      const height = Math.round(match.absoluteBoundingBox.height ?? 0)
      if (!width || !height) return null
      return `- ${section}: ${width}x${height}px`
    })
    .filter(Boolean)

  if (sectionHints.length === 0) return 'No size hints found'
  return sectionHints.join('\n')
}

async function fetchFigmaLayoutHints(figmaUrl: string, figmaToken: string, sections: string[]) {
  const fileKey = parseFigmaFileKey(figmaUrl)
  if (!fileKey) return null

  const nodeId = parseFigmaNodeId(figmaUrl)
  const base = `https://api.figma.com/v1/files/${fileKey}`
  const url = nodeId ? `${base}/nodes?ids=${encodeURIComponent(nodeId)}` : base

  const response = await fetch(url, {
    headers: { 'X-Figma-Token': figmaToken },
    cache: 'no-store',
  })

  if (!response.ok) return null
  const json = (await response.json()) as
    | { document?: FigmaNode }
    | { nodes?: Record<string, { document?: FigmaNode }> }

  let root: FigmaNode | undefined
  if ('nodes' in json && nodeId) {
    root = json.nodes?.[nodeId]?.document
  } else if ('document' in json) {
    root = json.document
  }

  if (!root) return null
  return summarizeFigmaLayout(root, sections)
}

async function fetchFigmaSectionImages(figmaUrl: string, figmaToken: string, sections: string[]) {
  const fileKey = parseFigmaFileKey(figmaUrl)
  if (!fileKey) return null

  const nodeId = parseFigmaNodeId(figmaUrl)
  const base = `https://api.figma.com/v1/files/${fileKey}`
  const url = nodeId ? `${base}/nodes?ids=${encodeURIComponent(nodeId)}` : base

  const response = await fetch(url, {
    headers: { 'X-Figma-Token': figmaToken },
    cache: 'no-store',
  })
  if (!response.ok) return null

  const json = (await response.json()) as
    | { document?: FigmaNode }
    | { nodes?: Record<string, { document?: FigmaNode }> }

  let root: FigmaNode | undefined
  if ('nodes' in json && nodeId) {
    root = json.nodes?.[nodeId]?.document
  } else if ('document' in json) {
    root = json.document
  }
  if (!root) return null

  const all = flattenNodes(root)
  const sectionMatches: SectionNodeMatch[] = sections
    .map((section) => {
      const node = pickSectionNode(all, section)
      if (!node) return null
      const width = node.absoluteBoundingBox?.width ? Math.round(node.absoluteBoundingBox.width) : null
      const height = node.absoluteBoundingBox?.height ? Math.round(node.absoluteBoundingBox.height) : null
      return { section, node, width, height }
    })
    .filter(Boolean) as SectionNodeMatch[]

  if (sectionMatches.length === 0) return null

  const ids = sectionMatches.map((m) => m.node.id)
  const imageUrl = `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(ids.join(','))}&format=png&scale=2`
  const imageRes = await fetch(imageUrl, {
    headers: { 'X-Figma-Token': figmaToken },
    cache: 'no-store',
  })
  if (!imageRes.ok) return null

  const imageJson = (await imageRes.json()) as { images?: Record<string, string> }
  const images = imageJson.images ?? {}
  const lines = sectionMatches
    .map((m) => {
      const img = images[m.node.id]
      if (!img) return null
      const size = m.width && m.height ? ` (${m.width}x${m.height}px)` : ''
      return `- ${m.section}: ${img}${size}`
    })
    .filter(Boolean)

  if (lines.length === 0) return null
  return { hints: lines.join('\n'), count: lines.length }
}

async function fetchHomepageSections(
  fileKey: string,
  homepageNodeId: string,
  figmaToken: string
): Promise<string[]> {
  const nodeIdEncoded = encodeURIComponent(homepageNodeId)
  const url = `https://api.figma.com/v1/files/${fileKey}/nodes?ids=${nodeIdEncoded}&depth=2`
  const res = await fetch(url, { headers: { 'X-Figma-Token': figmaToken }, cache: 'no-store' })
  if (!res.ok) return []
  const json = (await res.json()) as { nodes?: Record<string, { document?: FigmaNode }> }
  const document = json.nodes?.[homepageNodeId]?.document
  if (!document) return []
  return (document.children ?? [])
    .filter((n) => n.type === 'FRAME' || n.type === 'GROUP' || n.type === 'COMPONENT')
    .map((n) => n.name ?? '')
    .filter(Boolean)
}

export async function POST(request: Request) {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  const logs: string[] = []
  const apiKey = await getSetting('anthropic_api_key') ?? process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Anthropic API Key לא מוגדר. הגדירו אותו בהגדרות המערכת.' },
      { status: 500 }
    )
  }

  const payload = await request.json()
  const projectId = payload?.projectId as string | undefined
  if (!projectId) return NextResponse.json({ error: 'חסר projectId' }, { status: 400 })
  const autoApply = payload?.autoApply !== false

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any

  const { data: design } = await db
    .from('figma_designs')
    .select('figma_url, sections, notes, pages')
    .eq('project_id', projectId)
    .maybeSingle()

  if (!design) return NextResponse.json({ error: 'לא נמצא עיצוב Figma לפרויקט זה' }, { status: 404 })

  const { data: project } = await db
    .from('projects')
    .select('name, client_name')
    .eq('id', projectId)
    .maybeSingle()

  const payloadFigmaUrl = typeof payload?.figmaUrl === 'string' ? payload.figmaUrl.trim() : ''
  const payloadNotes = typeof payload?.notes === 'string' ? payload.notes.trim() : ''
  const figmaUrl: string = payloadFigmaUrl || design.figma_url || ''
  const notes: string = payloadNotes || design.notes || ''

  const figmaToken = await getSetting('figma_access_token') ?? process.env.FIGMA_ACCESS_TOKEN

  // Find homepage_desktop frame from saved pages mapping
  type SavedBlock = { figma_node_id: string; figma_name: string; label: string }
  type SavedPage = { figma_node_id: string; figma_name: string; type: string; notes: string; blocks?: SavedBlock[] }
  const savedPages: SavedPage[] = Array.isArray(design.pages) ? design.pages : []
  const homepagePage = savedPages.find((p) => p.type === 'homepage_desktop') ?? null

  // Use saved block labels as sections (user-defined names for Shopify matching)
  const homepageBlocks: SavedBlock[] = Array.isArray(homepagePage?.blocks) ? homepagePage!.blocks as SavedBlock[] : []
  const homepageNodeId: string | null = homepagePage?.figma_node_id ?? null

  let sections: string[] = homepageBlocks
    .map((b) => b.label?.trim() || b.figma_name?.trim())
    .filter(Boolean)

  if (sections.length > 0) {
    logs.push(`שימוש ב-${sections.length} בלוקים שהוגדרו ידנית`)
  } else {
    // Fall back to auto-fetch from Figma if no blocks saved
    if (figmaToken && homepagePage && figmaUrl) {
      const fileKey = parseFigmaFileKey(figmaUrl)
      if (fileKey) {
        try {
          const autoSections = await fetchHomepageSections(fileKey, homepagePage.figma_node_id, figmaToken)
          if (autoSections.length > 0) {
            sections = autoSections
            logs.push(`Figma API: נמצאו ${autoSections.length} קומות אוטומטית מהפריים "${homepagePage.figma_name}"`)
          } else {
            logs.push('Figma API: לא נמצאו ילדים בפריים')
          }
        } catch {
          logs.push('Figma API: שגיאה בשליפת קומות')
        }
      }
    }
    // Final fallback: manual sections field
    if (sections.length === 0) {
      sections = Array.isArray(design.sections) ? design.sections : []
      if (sections.length > 0) logs.push('שימוש ברשימת קומות ידנית')
    }
  }

  if (sections.length === 0) {
    return NextResponse.json(
      { error: 'לא נמצאו קומות לבנייה. הגדירו פריים "עמוד בית — דסקטופ" בטאב Figma.' },
      { status: 400 }
    )
  }

  // Build figmaUrl with node-id pointing to the homepage frame for accurate image fetch
  const effectiveFigmaUrl = (homepageNodeId && figmaUrl && !figmaUrl.includes('node-id'))
    ? `${figmaUrl}?node-id=${encodeURIComponent(homepageNodeId)}`
    : figmaUrl

  let figmaLayoutHints = 'No Figma API hints available'
  let figmaImageHints = 'No Figma image URLs available'
  if (figmaUrl && figmaToken) {
    try {
      const hints = await fetchFigmaLayoutHints(effectiveFigmaUrl, figmaToken, sections)
      if (hints) figmaLayoutHints = hints
      const imageHints = await fetchFigmaSectionImages(effectiveFigmaUrl, figmaToken, sections)
      if (imageHints?.hints) {
        figmaImageHints = imageHints.hints
        logs.push(`Figma API: נמשכו ${imageHints.count} תמונות קומות`)
      } else {
        logs.push('Figma API: לא נמצאו תמונות תואמות לקומות')
      }
      logs.push('Figma API: הצלחה בשליפת רמזי גדלים')
    } catch {
      logs.push('Figma API: נכשל, ממשיכים ללא רמזי גדלים')
    }
  } else if (figmaUrl) {
    logs.push('Figma API: דולג (חסר Figma Access Token)')
  }

  const prompt = `You are an expert Next.js + Tailwind CSS developer building a Shopify-style landing page (homepage) for an e-commerce store.

Project: ${project?.name ?? 'Store'}
Client: ${project?.client_name ?? ''}
Figma design URL: ${figmaUrl || 'Not provided'}
Designer notes: ${notes || 'None'}
Figma layout hints:
${figmaLayoutHints}
Figma section image URLs:
${figmaImageHints}

The homepage sections (in order) are:
${sections.map((s, i) => `${i + 1}. ${s}`).join('\n')}

Build a complete Next.js page component for the homepage.

Requirements:
- Use Tailwind CSS only (no external UI libraries)
- RTL layout (Hebrew store), dir="rtl" on root element
- Add section tags exactly in this format and order: // SECTION: <section name>
- Use ONLY the sections listed above (no extra sections, no missing sections)
- Realistic Hebrew placeholder text per section
- Mobile-first responsive design
- Semantic HTML (section, nav, footer, h1, h2, etc.)
- Sticky header: logo placeholder + nav links + cart icon
- Footer with contact info placeholders
- Prefer real <img> tags with meaningful alt text and explicit width/height classes
- Respect Figma proportions and sizes from hints when available
- If a section has a Figma image URL, use that URL in that exact section (do not replace it with random stock/unsplash)
- Export as: export default function HomePage()
- 'use client' at top if needed for interactions
- Keep code concise — avoid redundant wrapper divs and overly verbose inline styles
- CRITICAL: You MUST write the complete file from start to finish. Never truncate or cut off mid-component. The file must end with the closing brace of the exported function.

Return ONLY the complete TypeScript component code. No explanation. No markdown code fences.`

  try {
    const anthropic = new Anthropic({ apiKey })
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 16000,
      messages: [{ role: 'user', content: prompt }],
    })

    const code = message.content
      .filter((b) => b.type === 'text')
      .map((b) => (b as { type: 'text'; text: string }).text)
      .join('')
      .replace(/^```(?:tsx?|jsx?)?\n?/, '')
      .replace(/\n?```$/, '')
      .trim()

    logs.push(`הקוד נוצר בהצלחה (${sections.length} קומות)`)

    let applied = false
    let appliedPath: string | null = null
    let backupPath: string | null = null

    if (autoApply) {
      const targetPath = path.join(process.cwd(), 'src', 'app', 'page.tsx')
      const backupDir = path.join(process.cwd(), 'src', 'app', '__generated__', 'home-backups')
      const now = new Date().toISOString().replace(/[:.]/g, '-')
      const backupFile = path.join(backupDir, `page.backup.${now}.tsx`)

      try {
        await mkdir(backupDir, { recursive: true })
        const current = await readFile(targetPath, 'utf8')
        await writeFile(backupFile, current, 'utf8')
        await writeFile(targetPath, code, 'utf8')
        applied = true
        appliedPath = 'src/app/page.tsx'
        backupPath = path.relative(process.cwd(), backupFile)
        logs.push('הקוד הוחל אוטומטית על src/app/page.tsx')
      } catch (applyError) {
        const msg = applyError instanceof Error ? applyError.message : 'כשל לא ידוע'
        logs.push(`החלה אוטומטית נכשלה: ${msg}`)
        return NextResponse.json(
          { error: `הבנייה הצליחה אבל עדכון הקובץ נכשל: ${msg}`, code, logs },
          { status: 500 }
        )
      }
    } else {
      logs.push('החלה אוטומטית דולגה לפי בקשה')
    }

    return NextResponse.json({
      code,
      applied,
      appliedPath,
      backupPath,
      logs,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'שגיאה לא ידועה'
    logs.push(`שגיאה בבנייה: ${message}`)
    return NextResponse.json({ error: message, logs }, { status: 500 })
  }
}
