/**
 * POST /api/figma/debug
 * Returns raw Figma file structure for debugging — page names, frame names, depths.
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { getSetting } from '@/app/actions/settings'
import { requireAdminResponse } from '@/lib/auth'

function parseFigmaFileKey(url: string): string | null {
  const m = url?.match(/figma\.com\/(?:file|design|proto)\/([^/?]+)/i)
  return m?.[1] ?? null
}

type FigmaNode = { id: string; name: string; type: string; children?: FigmaNode[] }

function summarize(node: FigmaNode, depth = 0, maxDepth = 4): object {
  return {
    id: node.id,
    name: node.name,
    type: node.type,
    childCount: node.children?.length ?? 0,
    children: depth < maxDepth
      ? (node.children ?? []).slice(0, 20).map((c) => summarize(c, depth + 1, maxDepth))
      : undefined,
  }
}

export async function POST(request: Request) {
  const authErr = await requireAdminResponse()
  if (authErr) return authErr

  const { projectId } = await request.json() as { projectId?: string }
  if (!projectId) return Response.json({ error: 'חסר projectId' }, { status: 400 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const [{ data: proj }, { data: design }] = await Promise.all([
    db.from('projects').select('figma_token, figma_file_key').eq('id', projectId).maybeSingle(),
    db.from('figma_designs').select('figma_url').eq('project_id', projectId).maybeSingle(),
  ])

  const token: string =
    proj?.figma_token ||
    (await getSetting('figma_access_token')) ||
    process.env.FIGMA_ACCESS_TOKEN || ''

  const fileKey: string =
    proj?.figma_file_key ||
    parseFigmaFileKey(design?.figma_url ?? '') || ''

  if (!token || !fileKey) {
    return Response.json({ error: 'חסר token או fileKey', proj, design })
  }

  const res = await fetch(`https://api.figma.com/v1/files/${fileKey}?depth=5`, {
    headers: { 'X-Figma-Token': token },
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000),
  })

  if (!res.ok) {
    return Response.json({ error: `Figma API ${res.status}` }, { status: 400 })
  }

  const json = await res.json() as { document: FigmaNode; name: string }

  const pages = (json.document.children ?? []).filter((n) => n.type === 'PAGE')

  return Response.json({
    fileName: json.name,
    fileKey,
    pages: pages.map((p) => ({
      name: p.name,
      childCount: p.children?.length ?? 0,
      children: (p.children ?? []).slice(0, 30).map((c) => summarize(c, 0, 3)),
    })),
  })
}
