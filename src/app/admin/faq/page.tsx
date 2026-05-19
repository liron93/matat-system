import { getFaqItems, getFaqCategories } from '@/app/actions/faq'
import { FaqClient } from './FaqClient'
import { requireRole } from '@/lib/require-role'

export default async function AdminFaqPage() {
  await requireRole(['pm', 'super_admin'])
  const [categories, items] = await Promise.all([getFaqCategories(), getFaqItems()])
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">שאלות נפוצות</h1>
        <p className="text-sm text-gray-500 mt-0.5">נראה לכל הלקוחות בפורטל — לא ספציפי לפרויקט</p>
      </div>
      <FaqClient categories={categories} items={items} />
    </div>
  )
}
