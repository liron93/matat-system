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

function flattenNodes(node: FigmaRawNode, acc: FigmaRawNode[] = []): FigmaRawNode[] {
  acc.push(node)
  for (const child of node.children ?? []) flattenNodes(child, acc)
  return acc
}

function isLogoCandidate(name: string): boolean {
  const n = name.toLowerCase()
  return n.includes('logo') || n.includes('brand') || n === 'logotype'
}

export async function POST(request: Request) {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  const body = await request.json().catch(() => null)
  const figmaUrl = typeof body?.figmaUrl === 'string' ? body.figmaUrl.trim() : ''
  const nodeId = typeof body?.nodeId === 'string' ? body.nodeId.trim() : ''

  if (!figmaUrl) return NextResponse.json({ error: 'חסר figmaUrl' }, { status: 400 })

  const fileKey = parseFigmaFileKey(figmaUrl)
  if (!fileKey) return NextResponse.json({ error: 'URL לא תקין' }, { status: 400 })

  const figmaToken = (await getSetting('figma_access_token')) ?? process.env.FIGMA_ACCESS_TOKEN
  if (!figmaToken) return NextResponse.json({ error: 'חסר Figma Access Token' }, { status: 500 })

  // Fetch the homepage frame or full file
  const apiUrl = nodeId
    ? `https://api.figma.com/v1/files/${fileKey}/nodes?ids=${encodeURIComponent(nodeId)}&depth=5`
    : `https://api.figma.com/v1/files/${fileKey}?depth=4`

  const res = await fetch(apiUrl, {
    headers: { 'X-Figma-Token': figmaToken },
    cache: 'no-store',
  })
  if (!res.ok) return NextResponse.json({ error: `Figma API שגיאה ${res.status}` }, { status: 400 })

  const json = await res.json() as
    | { document?: FigmaRawNode }
    | { nodes?: Record<string, { document?: FigmaRawNode }> }

  let root: FigmaRawNode | undefined
  if ('nodes' in json && nodeId && json.nodes) {
    root = json.nodes[nodeId]?.document
  } else if ('document' in json) {
    root = json.document
  }
  if (!root) return NextResponse.json({ candidates: [] })

  const all = flattenNodes(root)
  const logoNodes = all.filter((n) => isLogoCandidate(n.name))

  if (logoNodes.length === 0) return NextResponse.json({ candidates: [] })

  // Fetch images for logo candidates
  const ids = logoNodes.slice(0, 10).map((n) => n.id)
  const imgUrl = `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(ids.join(','))}&format=png&scale=2`
  const imgRes = await fetch(imgUrl, {
    headers: { 'X-Figma-Token': figmaToken },
    cache: 'no-store',
  })

  const candidates: { id: string; name: string; url: string; width: number; height: number }[] = []
  if (imgRes.ok) {
    const imgJson = await imgRes.json() as { images?: Record<string, string | null> }
    for (const node of logoNodes.slice(0, 10)) {
      const url = imgJson.images?.[node.id]
      if (url) {
        candidates.push({
          id: node.id,
          name: node.name,
          url,
          width: Math.round(node.absoluteBoundingBox?.width ?? 0),
          height: Math.round(node.absoluteBoundingBox?.height ?? 0),
        })
      }
    }
  }

  return NextResponse.json({ candidates })
}
