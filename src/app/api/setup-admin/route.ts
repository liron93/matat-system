import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

const BOOTSTRAP_SECRET = process.env.SETUP_ADMIN_SECRET
const BOOTSTRAP_EMAIL = process.env.SETUP_ADMIN_EMAIL

export async function GET(request: Request) {
  // Allow bootstrap via secret token OR if the caller is already an authenticated admin
  const url = new URL(request.url)
  const secret = url.searchParams.get('secret')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const isBootstrap = BOOTSTRAP_SECRET && secret === BOOTSTRAP_SECRET
  if (!isBootstrap && !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const targetEmail = user?.email ?? BOOTSTRAP_EMAIL
  if (!targetEmail) {
    return NextResponse.json({ error: 'No target email. Set SETUP_ADMIN_EMAIL env var.' }, { status: 400 })
  }

  const admin = createAdminClient()

  // Look up the auth user by email
  const { data: { users }, error: listError } =
    await admin.auth.admin.listUsers()

  if (listError) {
    return NextResponse.json({ error: 'Failed to list users: ' + listError.message }, { status: 500 })
  }

  const targetUser = users.find((u) => u.email === targetEmail)

  if (!targetUser) {
    return NextResponse.json(
      { error: `No auth user found for ${targetEmail}. Create the user in Supabase Auth first.` },
      { status: 404 }
    )
  }

  // Delete any existing rows (handles duplicates), then insert fresh
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = admin as any

  await db.from('admins').delete().eq('auth_user_id', targetUser.id)

  const { error: insertError } = await db
    .from('admins')
    .insert({ auth_user_id: targetUser.id, email: targetEmail })

  if (insertError) {
    return NextResponse.json(
      { error: 'Insert failed: ' + insertError.message },
      { status: 500 }
    )
  }

  // Verify the row is there
  const { data: verify, error: verifyError } = await db
    .from('admins')
    .select('id, email, auth_user_id')
    .eq('auth_user_id', targetUser.id)
    .maybeSingle()

  if (verifyError || !verify) {
    return NextResponse.json(
      { error: 'Insert appeared to succeed but row not found. Check RLS policies.' },
      { status: 500 }
    )
  }

  return NextResponse.json({
    ok: true,
    message: `✓ ${targetEmail} is confirmed as admin.`,
    row: verify,
    authUserId: targetUser.id,
  })
}
