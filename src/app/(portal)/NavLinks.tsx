'use client'

import { NavTabs, type NavTab } from '@/components/NavTabs'

const links: NavTab[] = [
  { href: '/dashboard', label: 'לוח בקרה' },
  { href: '/tasks', label: 'משימות' },
  { href: '/updates', label: 'עדכונים' },
  { href: '/checklist', label: 'צ׳קליסט' },
  { href: '/trainings', label: 'הדרכות' },
  { href: '/tutorials', label: 'סרטונים' },
  { href: '/faq', label: 'שאלות נפוצות' },
]

export function NavLinks() {
  return (
    <NavTabs
      tabs={links}
      className="flex items-center gap-1"
      linkClass="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
      activeClass="bg-blue-50 text-blue-700"
      idleClass="text-gray-600 hover:bg-gray-100 hover:text-gray-900"
      pendingClass="opacity-70"
    />
  )
}
