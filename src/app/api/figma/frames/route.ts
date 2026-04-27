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

  const apiUrl = `https://api.figma.com/v1/files/${fileKey}?depth=2`
  const response = await fetch(apiUrl, {
    headers: { 'X-Figma-Token': figmaToken },
    cache: 'no-store',
  })

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    const msg =
      response.status === 403
        ? 'אין גישה לקובץ — ודאו שה-Access Token תקין ושהקובץ משותף'
        : `Figma API שגיאה ${response.status}`
    return NextResponse.json({ error: msg, detail: text.slice(0, 300) }, { status: 400 })
  }

  const json = (await response.json()) as {
    document?: { children?: FigmaRawNode[] }
  }

  const frames: { id: string; name: string; width: number; height: number }[] = []

  for (const page of json.document?.children ?? []) {
    for (const frame of page.children ?? []) {
      if (frame.type === 'FRAME') {
        frames.push({
          id: frame.id,
          name: frame.name,
          width: Math.round(frame.absoluteBoundingBox?.width ?? 0),
          height: Math.round(frame.absoluteBoundingBox?.height ?? 0),
        })
      }
    }
  }

  return NextResponse.json({ frames })
}
