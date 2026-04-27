'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const links = [
  { href: '/dashboard', label: 'לוח בקרה' },
  { href: '/tasks', label: 'משימות' },
  { href: '/updates', label: 'עדכונים' },
  { href: '/checklist', label: 'צ׳קליסט' },
  { href: '/trainings', label: 'הדרכות' },
  { href: '/tutorials', label: 'סרטונים' },
  { href: '/faq', label: 'שאלות נפוצות' },
]

export function NavLinks() {
  const pathname = usePathname()

  return (
    <nav className="flex items-center gap-1">
      {links.map(({ href, label }) => {
        const isActive = pathname === href
        return (
          <Link
            key={href}
            href={href}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-blue-50 text-blue-700'
                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
            }`}
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
