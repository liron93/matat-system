import { getSettings } from '@/app/actions/settings'
import { SettingsClient } from './SettingsClient'

const ALL_KEYS = [
  'anthropic_api_key',
  'figma_access_token',
  'clickup_api_token',
  'resend_api_key',
  'email_from',
  'app_url',
]

export default async function AdminSettingsPage() {
  const settings = await getSettings(ALL_KEYS)
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">הגדרות מערכת</h1>
        <p className="text-sm text-gray-500 mt-0.5">מפתחות API וקינפוגים — מאוחסנים בצורה מאובטחת בDB</p>
      </div>
      <SettingsClient initial={settings} />
    </div>
  )
}
