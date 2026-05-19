import { getTutorials } from '@/app/actions/tutorials'
import { TutorialsClient } from './TutorialsClient'
import { requireRole } from '@/lib/require-role'

export default async function AdminTutorialsPage() {
  await requireRole(['pm', 'super_admin'])
  const tutorials = await getTutorials()
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">סרטוני הדרכה</h1>
        <p className="text-sm text-gray-500 mt-0.5">נראה לכל הלקוחות בפורטל — לא ספציפי לפרויקט</p>
      </div>
      <TutorialsClient tutorials={tutorials} />
    </div>
  )
}
