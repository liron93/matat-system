import { createAdminClient } from '@/lib/supabase/admin'
import { WorkersClient } from './WorkersClient'
import { requireRole } from '@/lib/require-role'

export default async function WorkersPage() {
  await requireRole(['pm', 'super_admin'])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const { data } = await admin
    .from('workers')
    .select('id, clickup_user_id, name, email, avatar_url, role, is_active')
    .order('is_active', { ascending: false })
    .order('name')

  return (
    <WorkersClient
      initialWorkers={(data ?? []) as Parameters<typeof WorkersClient>[0]['initialWorkers']}
    />
  )
}
