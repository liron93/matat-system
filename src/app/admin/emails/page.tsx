import { getEmailTemplates } from '@/app/actions/email-templates'
import { EmailTemplatesClient } from './EmailTemplatesClient'
import { requireRole } from '@/lib/require-role'

export default async function AdminEmailsPage() {
  await requireRole(['pm', 'super_admin'])
  const templates = await getEmailTemplates()

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">תבניות מייל</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          כל המיילים האוטומטיים מהמערכת במקום אחד: עריכה, עיצוב, בחירת טריגר ושליחת טסט.
        </p>
      </div>
      <EmailTemplatesClient templates={templates} />
    </div>
  )
}
