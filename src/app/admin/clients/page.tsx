import { createAdminClient } from '@/lib/supabase/admin'
import { ClientsClient } from './ClientsClient'
import { requireRole } from '@/lib/require-role'

export default async function AdminClientsPage() {
  await requireRole(['pm', 'super_admin'])
  const admin = createAdminClient()

  const { data: clients } = await admin
    .from('clients')
    .select('*, projects(id, name, current_stage, status)')
    .order('created_at', { ascending: false })

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">לקוחות</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {clients?.length ?? 0} לקוחות במערכת
        </p>
      </div>

      <ClientsClient
        clients={(clients as Parameters<typeof ClientsClient>[0]['clients']) ?? []}
      />
    </div>
  )
}
