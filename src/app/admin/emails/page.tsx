import { getEmailTemplates } from '@/app/actions/email-templates'
import { EmailTemplatesClient } from './EmailTemplatesClient'

export default async function AdminEmailsPage() {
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
