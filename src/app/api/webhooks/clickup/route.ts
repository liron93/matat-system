import { NextResponse } from 'next/server'
import { createHmac } from 'crypto'
import { processTaskStatusChange } from '@/lib/clickup-sync'

type ClickUpHistoryItem = {
  field: string
  after?: { status?: string } | null
}

type ClickUpWebhookPayload = {
  event: string
  task_id?: string
  history_items?: ClickUpHistoryItem[]
}

function verifySignature(body: string, signature: string | null, secret: string): boolean {
  if (!signature) return false
  const expected = createHmac('sha256', secret).update(body).digest('hex')
  return signature === expected
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  const secret = process.env.CLICKUP_WEBHOOK_SECRET?.trim()
  if (!secret) {
    console.error('[ClickUp webhook] CLICKUP_WEBHOOK_SECRET is not configured — rejecting request')
    return NextResponse.json({ ok: false, error: 'Webhook not configured' }, { status: 503 })
  }

  const signature = request.headers.get('x-signature')
  if (!verifySignature(rawBody, signature, secret)) {
    return NextResponse.json({ ok: false, error: 'Invalid signature' }, { status: 401 })
  }

  let payload: ClickUpWebhookPayload
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 })
  }

  // Only handle task status updates
  if (payload.event !== 'taskStatusUpdated') {
    return NextResponse.json({ ok: true, skipped: true })
  }

  const taskId = payload.task_id
  if (!taskId) {
    return NextResponse.json({ ok: false, error: 'Missing task_id' }, { status: 400 })
  }

  // Extract new status from history_items
  const statusChange = payload.history_items?.find((h) => h.field === 'status')
  const newStatus = statusChange?.after?.status
  if (!newStatus) {
    return NextResponse.json({ ok: true, skipped: true })
  }

  const result = await processTaskStatusChange(taskId, newStatus)

  if ('error' in result) {
    console.error('[ClickUp webhook]', result.error)
    // Return 200 so ClickUp doesn't retry — the error is logged
    return NextResponse.json({ ok: false, error: result.error })
  }

  if ('skipped' in result) {
    return NextResponse.json({ ok: true, skipped: true })
  }

  return NextResponse.json({ ok: true, stage: result.stage, projectId: result.projectId })
}
