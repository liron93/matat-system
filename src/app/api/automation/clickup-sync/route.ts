import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { runClickUpPullSync } from '@/lib/clickup-sync'

async function isAdmin(): Promise<boolean> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return false

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const adminDb = createAdminClient() as any
  const { data } = await adminDb
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  return !!data
}

export async function POST(request: Request) {
  try {
    const providedSecret = request.headers.get('x-cron-secret')
    const expectedSecret = process.env.CRON_SECRET?.trim()

    const allowedBySecret = !!expectedSecret && providedSecret === expectedSecret
    const allowedByAdmin = allowedBySecret ? true : await isAdmin()

    if (!allowedByAdmin) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const result = await runClickUpPullSync()
    return NextResponse.json({ ok: true, result })
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Sync failed',
      },
      { status: 500 }
    )
  }
}
