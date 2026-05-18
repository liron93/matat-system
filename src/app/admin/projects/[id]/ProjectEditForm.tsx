'use client'

import { useState, useTransition } from 'react'
import { updateProject } from '@/app/actions/admin'
import type { Project } from '@/types/database'

const STAGES = [
  { number: 1, name: 'קליטת פרויקט' },
  { number: 2, name: 'עיצוב' },
  { number: 3, name: 'התחלת פיתוח' },
  { number: 4, name: 'פיתוח' },
  { number: 5, name: 'בדיקות QA' },
  { number: 6, name: 'בדיקת עיצוב' },
  { number: 7, name: 'בדיקה סופית' },
  { number: 8, name: 'עלייה לאוויר' },
]

export function ProjectEditForm({
  project,
  activeWorkers = [],
}: {
  project: Project
  activeWorkers?: Array<{ id: string; name: string; role: string | null }>
}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  function handleSubmit(formData: FormData) {
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const result = await updateProject(project.id, formData)
      if (result.error) {
        setError(result.error)
      } else {
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      }
    })
  }

  return (
    <form action={handleSubmit} className="space-y-5">
      {/* Project name + client name */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            שם הפרויקט *
          </label>
          <input
            name="name"
            defaultValue={project.name}
            required
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            שם עסק (תצוגה)
          </label>
          <input
            name="client_name"
            defaultValue={project.client_name}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Stage + Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            שלב נוכחי
          </label>
          <select
            name="current_stage"
            defaultValue={project.current_stage}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {STAGES.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            סטטוס
          </label>
          <select
            name="status"
            defaultValue={project.status}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="active">פעיל</option>
            <option value="completed">הושלם</option>
            <option value="on_hold">בהמתנה</option>
          </select>
        </div>
      </div>

      {/* Dates */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            תאריך חתימה על חוזה
          </label>
          <input
            name="start_date"
            type="date"
            defaultValue={project.start_date ?? ''}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            תאריך התחלת בנייה
            <span className="mr-1 text-xs font-normal text-gray-400">(אחרי אישור עיצוב)</span>
          </label>
          <input
            name="build_start_date"
            type="date"
            defaultValue={project.build_start_date ?? ''}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            צפי סיום
          </label>
          <input
            name="estimated_end"
            type="date"
            defaultValue={project.estimated_end ?? ''}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Team */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {([
          { name: 'pm_name', label: 'מנהל פרויקט', value: project.pm_name, role: 'pm' },
          { name: 'designer_name', label: 'מעצב/ת', value: project.designer_name, role: 'designer' },
          { name: 'developer_name', label: 'מפתח/ת', value: project.developer_name, role: 'developer' },
        ] as const).map(({ name, label, value, role }) => {
          const roleWorkers = activeWorkers.filter((w) => !w.role || w.role === role)
          const currentInList = roleWorkers.some((w) => w.name === value)
          return (
            <div key={name}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
              {activeWorkers.length > 0 ? (
                <select
                  name={name}
                  defaultValue={value ?? ''}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">— לא משויך —</option>
                  {!currentInList && value && (
                    <option value={value}>{value}</option>
                  )}
                  {roleWorkers.map((w) => (
                    <option key={w.id} value={w.name}>{w.name}</option>
                  ))}
                </select>
              ) : (
                <input
                  name={name}
                  defaultValue={value ?? ''}
                  placeholder="שם..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              )}
            </div>
          )
        })}
      </div>

      {/* Training */}
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          name="training_completed"
          id="training_completed"
          defaultChecked={project.training_completed}
          className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
        <label htmlFor="training_completed" className="text-sm font-medium text-gray-700 cursor-pointer">
          הדרכה בוצעה
          <span className="mr-1 text-xs font-normal text-gray-400">(סמן אם הפרויקט כבר עבר הדרכה לפני שהמערכת נבנתה)</span>
        </label>
      </div>

      {/* ClickUp */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          ClickUp Task ID
        </label>
        <input
          name="clickup_task_id"
          defaultValue={project.clickup_task_id ?? ''}
          placeholder="86a123xyz"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      {/* Microsoft Teams */}
      <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-4 space-y-3">
        <p className="text-sm font-semibold text-sky-900">Microsoft Teams (סנכרון יומן)</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Teams Group ID
            </label>
            <input
              name="teams_group_id"
              defaultValue={project.teams_group_id ?? ''}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Teams Channel ID
            </label>
            <input
              name="teams_channel_id"
              defaultValue={project.teams_channel_id ?? ''}
              placeholder="19:xxxx@thread.tacv2"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>
        <p className="text-xs text-sky-700">
          הגדרות אלו מאפשרות סנכרון אוטומטי של עדכוני יומן מהערוץ ב-Teams.
        </p>
      </div>

      {/* Shopify automation */}
      <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
        <p className="text-sm font-semibold text-indigo-900">Shopify Automation</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Shopify Store Domain
            </label>
            <input
              name="shopify_store_domain"
              defaultValue={project.shopify_store_domain ?? ''}
              placeholder="my-store.myshopify.com"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Shopify Admin Access Token
            </label>
            <input
              name="shopify_admin_access_token"
              type="password"
              placeholder="השאר ריק כדי לא לשנות"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">
              מטעמי אבטחה הטוקן הקיים לא מוצג. הזינו מחדש רק אם רוצים לעדכן.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
        >
          {isPending ? 'שומר...' : 'שמור שינויים'}
        </button>
        {saved && (
          <span className="text-sm text-green-600 font-medium">✓ נשמר</span>
        )}
      </div>
    </form>
  )
}
