'use client'

import { useState } from 'react'
import Link from 'next/link'
import { NewClientForm } from './NewClientForm'
import type { Client, Project } from '@/types/database'

type ClientWithProjects = Client & { projects: Pick<Project, 'id' | 'name' | 'current_stage' | 'status'>[] }

export function ClientsClient({ clients }: { clients: ClientWithProjects[] }) {
  const [showNewClient, setShowNewClient] = useState(false)
  const [search, setSearch] = useState('')

  const filtered = clients.filter(
    (c) =>
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.company_name ?? '').toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <>
      <div className="flex gap-3 mb-6">
        <input
          type="search"
          placeholder="חיפוש לפי שם, עסק או אימייל..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <button
          onClick={() => setShowNewClient(true)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
        >
          + לקוח חדש
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">לא נמצאו לקוחות</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((client) => {
            return (
              <div
                key={client.id}
                className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm"
              >
                {/* Avatar + name */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold shrink-0">
                    {client.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 truncate">
                      {client.name}
                    </p>
                    {client.company_name && (
                      <p className="text-xs text-gray-500 truncate">
                        {client.company_name}
                      </p>
                    )}
                  </div>
                </div>

                {/* Contact */}
                <div className="space-y-1 text-sm text-gray-500 mb-4">
                  <p className="truncate">{client.email}</p>
                  {client.phone && <p>{client.phone}</p>}
                </div>

                {/* Projects */}
                {client.projects.length > 0 ? (
                  <div className="space-y-1.5">
                    {client.projects.map((p) => (
                      <Link
                        key={p.id}
                        href={`/admin/projects/${p.id}`}
                        className="flex items-center justify-between rounded-lg bg-gray-50 hover:bg-gray-100 px-3 py-1.5 transition-colors"
                      >
                        <span className="text-sm text-gray-700 truncate">
                          {p.name}
                        </span>
                        <span
                          className={`shrink-0 text-xs font-medium mr-2 ${
                            p.status === 'active'
                              ? 'text-green-600'
                              : p.status === 'completed'
                              ? 'text-blue-600'
                              : 'text-amber-600'
                          }`}
                        >
                          שלב {p.current_stage}
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">אין פרויקטים</p>
                )}

                {/* Footer */}
                <div className="mt-3 pt-3 border-t border-gray-100 text-xs text-gray-400">
                  נרשם:{' '}
                  {new Intl.DateTimeFormat('he-IL', {
                    month: 'short',
                    year: 'numeric',
                  }).format(new Date(client.created_at))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showNewClient && (
        <NewClientForm onClose={() => setShowNewClient(false)} />
      )}
    </>
  )
}
