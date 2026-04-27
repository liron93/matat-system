import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { ChecklistPortal } from './ChecklistPortal'
import { isClientVisibleItem, normalizeChecklistItems, mergeWithDefaults } from '@/lib/checklist-utils'
import { getGlobalChecklistTemplate } from '@/lib/checklist-global'
import type { Client, Project, ChecklistItem } from '@/types/database'

export default async function ChecklistPage() {
  const globalChecklistTemplate = await getGlobalChecklistTemplate()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: clientRow } = await supabase
    .from('clients')
    .select('*')
    .eq('auth_user_id', user.id)
    .single()
  const client = clientRow as Client | null

  if (!client) {
    return (
      <div className="text-center py-20 text-gray-500">
        לא נמצא חשבון לקוח. פנה לצוות MATAT.
      </div>
    )
  }

  const { data: projectRow } = await supabase
    .from('projects')
    .select('*')
    .eq('client_id', client.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  const project = projectRow as Project | null

  if (!project) {
    return (
      <div className="text-center py-20 text-gray-500">
        אין פרויקטים פעילים כרגע.
      </div>
    )
  }

  // Fetch checklist via admin client (RLS blocks client reads)
  const admin = createAdminClient()
  const { data: checklistRaw } = await admin
    .from('launch_checklists')
    .select('items')
    .eq('project_id', project.id)
    .maybeSingle()
  const checklistRow = checklistRaw as { items: unknown } | null

  const rawItems = checklistRow?.items
  const sourceItems: ChecklistItem[] = Array.isArray(rawItems) && rawItems.length > 0
    ? (rawItems as ChecklistItem[])
    : globalChecklistTemplate
  const items = mergeWithDefaults(normalizeChecklistItems(sourceItems), globalChecklistTemplate).filter(isClientVisibleItem)

  const checkedCount = items.filter((i) => i.checked).length
  const totalCount = items.length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">צ׳קליסט עלייה לאוויר</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {project.name} — {checkedCount} מתוך {totalCount} פריטים הושלמו
        </p>
      </div>

      {checkedCount === totalCount && totalCount > 0 && (
        <div className="rounded-xl bg-green-50 border border-green-200 px-5 py-4 text-center">
          <p className="text-green-700 font-semibold text-lg">🚀 כל הפריטים הושלמו — מוכנים לעלייה לאוויר!</p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <ChecklistPortal projectId={project.id} initialItems={items} />
      </div>

      <p className="text-xs text-gray-400 text-center">
        לחצו על פריט כדי לפתוח אותו, לקרוא את ההסבר ולהגיש תוכן
      </p>
    </div>
  )
}
