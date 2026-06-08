import { getSettings } from '@/app/actions/settings'
import { getAdminSession } from '@/lib/admin-session'
import { SettingsClient } from './SettingsClient'

const BASE_KEYS = [
  'anthropic_api_key',
  'figma_access_token',
  'clickup_api_token',
  'resend_api_key',
  'email_from',
  'app_url',
]

const SUPER_ADMIN_KEYS = [
  'clickup_team_id',
  'clickup_template_space_id',
  'morning_brief_email',
  'onboarding_enabled',
]

export default async function AdminSettingsPage() {
  const session = await getAdminSession()
  const isSuperAdmin = session?.role === 'super_admin'

  const keys = isSuperAdmin ? [...BASE_KEYS, ...SUPER_ADMIN_KEYS] : BASE_KEYS
  const settings = await getSettings(keys)

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">הגדרות מערכת</h1>
        <p className="text-sm text-gray-500 mt-0.5">מפתחות API וקינפוגים — מאוחסנים בצורה מאובטחת בDB</p>
      </div>
      <SettingsClient initial={settings} isSuperAdmin={isSuperAdmin} />
    </div>
  )
}
