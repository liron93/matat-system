'use client'

import { useState, useTransition } from 'react'
import { saveSettings } from '@/app/actions/settings'

interface SettingField {
  key: string
  label: string
  placeholder: string
  description: string
  secret?: boolean
  group: string
}

const BASE_FIELDS: SettingField[] = [
  {
    key: 'anthropic_api_key',
    label: 'Anthropic API Key',
    placeholder: 'sk-ant-...',
    description: 'מפתח ל-Claude AI — משמש לבניית עמודי בית מ-Figma ולדיווח הבוקרי',
    secret: true,
    group: 'AI',
  },
  {
    key: 'figma_access_token',
    label: 'Figma Access Token',
    placeholder: 'figd_...',
    description: 'אופציונלי: מאפשר למערכת לקרוא גדלים/מבנה מה-Figma API ולשפר התאמה',
    secret: true,
    group: 'AI',
  },
  {
    key: 'clickup_api_token',
    label: 'ClickUp API Token',
    placeholder: 'pk_...',
    description: 'מפתח API ל-ClickUp למסלול סנכרון Pull (ללא Webhook)',
    secret: true,
    group: 'ClickUp',
  },
  {
    key: 'resend_api_key',
    label: 'Resend API Key',
    placeholder: 're_...',
    description: 'מפתח לשליחת מיילים אוטומטיים ללקוחות',
    secret: true,
    group: 'מיילים',
  },
  {
    key: 'email_from',
    label: 'כתובת שולח מיילים',
    placeholder: 'noreply@matat.co.il',
    description: 'הכתובת שתופיע כשולח בכל המיילים',
    group: 'מיילים',
  },
  {
    key: 'app_url',
    label: 'כתובת הפורטל',
    placeholder: 'https://portal.matat.co.il',
    description: 'הכתובת הציבורית של הפורטל — מופיעה בקישורים במיילים',
    group: 'כללי',
  },
  {
    key: 'microsoft_tenant_id',
    label: 'Microsoft Tenant ID',
    placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    description: 'Azure AD Tenant ID לאינטגרציה עם Teams',
    group: 'Microsoft Teams',
  },
  {
    key: 'microsoft_client_id',
    label: 'Microsoft Client ID',
    placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    description: 'Client ID של רישום האפליקציה ב-Azure',
    group: 'Microsoft Teams',
  },
  {
    key: 'microsoft_client_secret',
    label: 'Microsoft Client Secret',
    placeholder: '...',
    description: 'Client Secret של רישום האפליקציה — דורש הרשאת ChannelMessage.Read.All',
    secret: true,
    group: 'Microsoft Teams',
  },
]

const SUPER_ADMIN_FIELDS: SettingField[] = [
  {
    key: 'clickup_team_id',
    label: 'ClickUp Team ID (Workspace)',
    placeholder: '1234567',
    description: 'ה-ID של ה-Workspace ב-ClickUp — נדרש לפתיחת Space חדש לכל פרויקט',
    group: 'סופר אדמין',
  },
  {
    key: 'clickup_template_space_id',
    label: 'ClickUp Template Space ID',
    placeholder: '9876543',
    description: 'ה-ID של ה-Space התבנית שישוכפל לכל לקוח חדש שנכנס מה-CRM',
    group: 'סופר אדמין',
  },
  {
    key: 'morning_brief_email',
    label: 'אימייל לדיווח הבוקרי',
    placeholder: 'you@matat.co.il',
    description: 'כתובת המייל שתקבל את הדיווח האוטומטי כל בוקר (Claude מסכם את כל הפרויקטים)',
    group: 'סופר אדמין',
  },
]

const BASE_GROUPS = ['כללי', 'AI', 'ClickUp', 'מיילים', 'Microsoft Teams']

export function SettingsClient({
  initial,
  isSuperAdmin,
}: {
  initial: Record<string, string>
  isSuperAdmin: boolean
}) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(
      [...BASE_FIELDS, ...SUPER_ADMIN_FIELDS].map((f) => [f.key, initial[f.key] ?? ''])
    )
  )
  const [onboardingEnabled, setOnboardingEnabled] = useState(
    initial['onboarding_enabled'] !== 'false'
  )
  const [showSecret, setShowSecret] = useState<Record<string, boolean>>({})
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [syncSummary, setSyncSummary] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [isSyncing, startSyncTransition] = useTransition()

  function handleSave() {
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const toSave: Record<string, string> = {}
      for (const [k, v] of Object.entries(values)) {
        if (v.trim()) toSave[k] = v.trim()
      }
      if (isSuperAdmin) {
        toSave['onboarding_enabled'] = String(onboardingEnabled)
      }
      const result = await saveSettings(toSave)
      if (result.error) setError(result.error)
      else {
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      }
    })
  }

  function handleRunClickupSync() {
    setSyncError(null)
    setSyncSummary(null)
    startSyncTransition(async () => {
      try {
        const response = await fetch('/api/automation/clickup-sync', { method: 'POST' })
        const payload = (await response.json()) as {
          ok?: boolean
          error?: string
          result?: { checked: number; changed: number; skipped: number; errors: Array<{ projectId: string; message: string }> }
        }
        if (!response.ok || !payload.ok || !payload.result) {
          setSyncError(payload.error ?? 'שגיאה בהרצת הסנכרון')
          return
        }
        const details = payload.result.errors.length ? `, שגיאות: ${payload.result.errors.length}` : ''
        setSyncSummary(`נבדקו ${payload.result.checked} פרויקטים, עודכנו ${payload.result.changed}, דולגו ${payload.result.skipped}${details}`)
      } catch (e) {
        setSyncError(e instanceof Error ? e.message : 'שגיאה לא ידועה')
      }
    })
  }

  const allGroups = isSuperAdmin ? [...BASE_GROUPS, 'סופר אדמין'] : BASE_GROUPS
  const allFields = isSuperAdmin ? [...BASE_FIELDS, ...SUPER_ADMIN_FIELDS] : BASE_FIELDS

  return (
    <div className="space-y-8">
      {allGroups.map((group) => {
        const fields = allFields.filter((f) => f.group === group)
        const isSuperAdminGroup = group === 'סופר אדמין'

        return (
          <div
            key={group}
            className={`bg-white rounded-2xl border overflow-hidden ${
              isSuperAdminGroup ? 'border-purple-200' : 'border-gray-200'
            }`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center gap-2 ${
                isSuperAdminGroup
                  ? 'border-purple-100 bg-purple-50'
                  : 'border-gray-100 bg-gray-50'
              }`}
            >
              {isSuperAdminGroup && <span className="text-purple-500">🔐</span>}
              <h2
                className={`text-sm font-semibold ${
                  isSuperAdminGroup ? 'text-purple-700' : 'text-gray-700'
                }`}
              >
                {group}
              </h2>
            </div>

            <div className="p-6 space-y-5">
              {fields.map((field) => (
                <div key={field.key}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {field.label}
                  </label>
                  <div className="relative">
                    <input
                      type={field.secret && !showSecret[field.key] ? 'password' : 'text'}
                      value={values[field.key]}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={
                        field.secret && initial[field.key]
                          ? '••••••••••••••••••• (שמור — השאר ריק כדי לא לשנות)'
                          : field.placeholder
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 pr-10"
                    />
                    {field.secret && (
                      <button
                        type="button"
                        onClick={() => setShowSecret((prev) => ({ ...prev, [field.key]: !prev[field.key] }))}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                      >
                        {showSecret[field.key] ? 'הסתר' : 'הצג'}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{field.description}</p>
                  {field.secret && initial[field.key] && (
                    <p className="text-xs text-green-600 mt-0.5">✓ מפתח שמור</p>
                  )}
                </div>
              ))}

              {/* Onboarding toggle — super admin group only */}
              {isSuperAdminGroup && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    סדרת אימיילים ל-Onboarding (ימים 1/3/7)
                  </label>
                  <button
                    type="button"
                    onClick={() => setOnboardingEnabled((v) => !v)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      onboardingEnabled ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        onboardingEnabled ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                  <span className={`mr-3 text-sm ${onboardingEnabled ? 'text-blue-700' : 'text-gray-500'}`}>
                    {onboardingEnabled ? 'פעיל' : 'כבוי'}
                  </span>
                  <p className="text-xs text-gray-400 mt-1">
                    כאשר כבוי — הסדרה לא תישלח לאף לקוח חדש
                  </p>
                </div>
              )}
            </div>
          </div>
        )
      })}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-5 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-gray-700">בדיקת סנכרון ClickUp</h3>
        <p className="mt-1 text-xs text-gray-500">
          מריץ סנכרון ידני לפי `clickup_task_id` ומעדכן שלב פרויקט במערכת (גיבוי ל-Webhook).
        </p>
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={handleRunClickupSync}
            disabled={isSyncing}
            className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-60 transition-colors"
          >
            {isSyncing ? 'מריץ סנכרון...' : 'הרץ סנכרון עכשיו'}
          </button>
          {syncSummary && <span className="text-sm text-green-700">{syncSummary}</span>}
        </div>
        {syncError && (
          <div className="mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            {syncError}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={isPending}
          className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
        >
          {isPending ? 'שומר...' : 'שמור הגדרות'}
        </button>
        {saved && <span className="text-sm text-green-600 font-medium">✓ נשמר בהצלחה</span>}
      </div>
    </div>
  )
}
