import { createAdminClient } from '@/lib/supabase/admin'
import Link from 'next/link'

export default async function LaunchApprovalPage({
  params,
}: {
  params: { token: string }
}) {
  const admin = createAdminClient()
  const { data: approvalRaw } = await admin
    .from('project_launch_approvals')
    .select('approved, approved_at, full_name, projects(name)')
    .eq('request_token', params.token)
    .maybeSingle()

  const approval = approvalRaw as {
    approved: boolean
    approved_at: string | null
    full_name: string | null
    projects: { name: string } | null
  } | null

  if (!approval) {
    return (
      <main className="min-h-screen bg-gray-50 px-4 py-16">
        <div className="mx-auto max-w-xl rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">הקישור אינו תקין</h1>
          <p className="mt-3 text-sm text-gray-600">לא הצלחנו למצוא בקשת אישור תקפה עבור הקישור הזה.</p>
        </div>
      </main>
    )
  }

  if (approval.approved) {
    return (
      <main className="min-h-screen bg-gray-50 px-4 py-16">
        <div className="mx-auto max-w-xl rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">האישור כבר התקבל</h1>
          <p className="mt-3 text-sm text-gray-600">
            תודה {approval.full_name ?? ''}, האישור עבור {approval.projects?.name ?? 'הפרויקט'} נשמר בהצלחה.
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-16">
      <div className="mx-auto max-w-xl rounded-3xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="text-center">
          <p className="text-sm font-semibold text-blue-600">MATAT</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">אישור עלייה לאוויר</h1>
          <p className="mt-3 text-sm leading-7 text-gray-600">
            נשמח לקבל אישור קצר שהאתר <strong>{approval.projects?.name ?? 'שלכם'}</strong> עלה לאוויר ונראה תקין.
          </p>
        </div>

        <form action={`/api/launch-approval/${params.token}`} method="POST" className="mt-8 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">שם מלא</label>
            <input
              name="full_name"
              required
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <label className="flex items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
            <input name="approved" type="checkbox" value="yes" required className="mt-0.5" />
            אני מאשר/ת שהאתר עלה לאוויר, נבדק על ידי, ונראה תקין מבחינתי.
          </label>
          <button
            type="submit"
            className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            שלח אישור
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-gray-400">
          אם צריך לעדכן משהו באתר לפני אישור, אפשר לחזור למייל ולענות לצוות.
        </p>
        <p className="mt-2 text-center text-xs text-gray-400">
          <Link href="/" className="text-blue-600 hover:text-blue-800">חזרה לאתר</Link>
        </p>
      </div>
    </main>
  )
}
