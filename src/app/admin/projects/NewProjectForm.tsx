'use client'

import { useState, useTransition } from 'react'
import { createProject } from '@/app/actions/admin'
import type { Client } from '@/types/database'

export function NewProjectForm({
  clients,
  activeWorkers = [],
  onClose,
}: {
  clients: Client[]
  activeWorkers?: Array<{ id: string; name: string; role: string | null }>
  onClose: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)

  function handleClientChange(clientId: string) {
    const client = clients.find((c) => c.id === clientId) ?? null
    setSelectedClient(client)
  }

  function handleSubmit(formData: FormData) {
    setError(null)
    startTransition(async () => {
      const result = await createProject(formData)
      if (result.error) {
        setError(result.error)
      } else {
        onClose()
      }
    })
  }

  // Derive display name: company_name preferred, fall back to contact name
  const derivedClientName = selectedClient
    ? (selectedClient.company_name || selectedClient.name)
    : ''

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-gray-900">פרויקט חדש</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ✕
          </button>
        </div>

        <form action={handleSubmit} className="space-y-4">
          {/* Client selector */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              לקוח *
            </label>
            <select
              name="client_id"
              required
              onChange={(e) => handleClientChange(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">בחר לקוח...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}{c.company_name ? ` — ${c.company_name}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Project name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              שם הפרויקט *
            </label>
            <input
              name="name"
              required
              placeholder="חנות אופנה"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Client display name — auto-filled, read-only */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              שם עסק לתצוגה
              <span className="text-gray-400 font-normal text-xs mr-1">(מתמלא אוטומטית)</span>
            </label>
            <input
              name="client_name"
              value={derivedClientName}
              readOnly
              placeholder="יתמלא לאחר בחירת לקוח"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-600 cursor-not-allowed"
            />
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                תאריך חתימה על חוזה
              </label>
              <input
                name="start_date"
                type="date"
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
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Team */}
          <div className="grid grid-cols-3 gap-3">
            {([
              { name: 'pm_name', label: 'מנהל פרויקט', role: 'pm' },
              { name: 'designer_name', label: 'מעצב/ת', role: 'designer' },
              { name: 'developer_name', label: 'מפתח/ת', role: 'developer' },
            ] as const).map(({ name, label, role }) => {
              const roleWorkers = activeWorkers.filter((w) => !w.role || w.role === role)
              return (
                <div key={name}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {label}
                  </label>
                  {activeWorkers.length > 0 ? (
                    <select
                      name={name}
                      defaultValue=""
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">— לא משויך —</option>
                      {roleWorkers.map((w) => (
                        <option key={w.id} value={w.name}>{w.name}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      name={name}
                      placeholder="שם..."
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  )}
                </div>
              )
            })}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              ClickUp Task ID
            </label>
            <input
              name="clickup_task_id"
              placeholder="86a123xyz"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Shopify automation */}
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
            <p className="text-sm font-medium text-indigo-800">Shopify Automation (אופציונלי)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Shopify Store Domain
                </label>
                <input
                  name="shopify_store_domain"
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
                  placeholder="shpat_..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Handle לעמוד תקנון
                </label>
                <input
                  name="shopify_terms_handle"
                  placeholder="terms-and-conditions"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Handle לעמוד פרטיות
                </label>
                <input
                  name="shopify_privacy_handle"
                  placeholder="privacy-policy"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="flex gap-3 justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
            >
              ביטול
            </button>
            <button
              type="submit"
              disabled={isPending || !selectedClient}
              className="px-5 py-2 rounded-lg bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {isPending ? 'יוצר...' : 'צור פרויקט'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
