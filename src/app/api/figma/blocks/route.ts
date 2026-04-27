import { NextResponse } from 'next/server'
import { getSetting } from '@/app/actions/settings'
import { requireAdminResponse } from '@/lib/auth'

function parseFigmaFileKey(url: string): string | null {
  const m = url.match(/figma\.com\/(?:file|design|proto)\/([^/?]+)/i)
  return m?.[1] ?? null
}

type FigmaRawNode = {
  id: string
  name: string
  type: string
  absoluteBoundingBox?: { width?: number; height?: number }
  children?: FigmaRawNode[]
}

export async function POST(request: Request) {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  const body = await request.json().catch(() => null)
  const figmaUrl = typeof body?.figmaUrl === 'string' ? body.figmaUrl.trim() : ''
  const nodeId = typeof body?.nodeId === 'string' ? body.nodeId.trim() : ''

  if (!figmaUrl || !nodeId) {
    return NextResponse.json({ error: 'חסר figmaUrl או nodeId' }, { status: 400 })
  }

  const fileKey = parseFigmaFileKey(figmaUrl)
  if (!fileKey) {
    return NextResponse.json({ error: 'URL של Figma לא תקין' }, { status: 400 })
  }

  const figmaToken = (await getSetting('figma_access_token')) ?? process.env.FIGMA_ACCESS_TOKEN
  if (!figmaToken) {
    return NextResponse.json(
      { error: 'חסר Figma Access Token — הגדירו אותו בהגדרות המערכת' },
      { status: 500 }
    )
  }

  const apiUrl = `https://api.figma.com/v1/files/${fileKey}/nodes?ids=${encodeURIComponent(nodeId)}&depth=2`
  const response = await fetch(apiUrl, {
    headers: { 'X-Figma-Token': figmaToken },
    cache: 'no-store',
  })

  if (!response.ok) {
    const msg =
      response.status === 403
        ? 'אין גישה לקובץ — ודאו שה-Access Token תקין ושהקובץ משותף'
        : `Figma API שגיאה ${response.status}`
    return NextResponse.json({ error: msg }, { status: 400 })
  }

  const json = (await response.json()) as {
    nodes?: Record<string, { document?: FigmaRawNode }>
  }

  const document = json.nodes?.[nodeId]?.document
  if (!document) {
    return NextResponse.json({ error: 'הפריים לא נמצא' }, { status: 404 })
  }

  const blocks = (document.children ?? [])
    .filter((n) => ['FRAME', 'GROUP', 'COMPONENT', 'COMPONENT_SET', 'SECTION'].includes(n.type))
    .map((n) => ({
      id: n.id,
      name: n.name,
      width: Math.round(n.absoluteBoundingBox?.width ?? 0),
      height: Math.round(n.absoluteBoundingBox?.height ?? 0),
    }))

  // Fetch preview images for all blocks in one API call
  const previews: Record<string, string> = {}
  if (blocks.length > 0) {
    const ids = blocks.map((b) => b.id).join(',')
    const imgUrl = `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(ids)}&format=png&scale=0.5`
    try {
      const imgRes = await fetch(imgUrl, {
        headers: { 'X-Figma-Token': figmaToken },
        cache: 'no-store',
      })
      if (imgRes.ok) {
        const imgJson = (await imgRes.json()) as { images?: Record<string, string | null> }
        for (const [id, url] of Object.entries(imgJson.images ?? {})) {
          if (url) previews[id] = url
        }
      }
    } catch {
      // previews are best-effort
    }
  }

  return NextResponse.json({ blocks, previews })
}
