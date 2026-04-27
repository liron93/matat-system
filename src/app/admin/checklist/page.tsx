import { LaunchChecklist } from '@/app/admin/projects/[id]/LaunchChecklist'
import { getGlobalChecklistTemplate } from '@/lib/checklist-global'

export default async function AdminChecklistPage() {
  const checklistItems = await getGlobalChecklistTemplate()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">צ׳קליסט גלובלי</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          זו התבנית שתשויך אוטומטית לכל פרויקט חדש. פרויקטים קיימים נשארים עם הצ׳קליסט הקיים שלהם.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <LaunchChecklist initialItems={checklistItems} mode="global" />
      </div>
    </div>
  )
}
