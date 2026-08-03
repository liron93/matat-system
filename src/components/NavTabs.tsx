'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

export interface NavTab {
  href: string
  label: string
}

/**
 * Navigation tabs with optimistic highlighting.
 *
 * usePathname() only updates once the server has responded with the new route,
 * so on a slow connection the clicked tab stays un-highlighted and the UI feels
 * frozen. We highlight the clicked tab immediately and clear that optimistic
 * state once the real pathname catches up.
 */
export function NavTabs({
  tabs,
  className = '',
  activeClass,
  idleClass,
  pendingClass = '',
  linkClass,
}: {
  tabs: NavTab[]
  className?: string
  activeClass: string
  idleClass: string
  pendingClass?: string
  linkClass: string
}) {
  const pathname = usePathname()
  const [pending, setPending] = useState<string | null>(null)

  // The navigation completed (or was replaced) — drop the optimistic state.
  useEffect(() => {
    setPending(null)
  }, [pathname])

  const shown = pending ?? pathname

  return (
    <nav className={className}>
      {tabs.map(({ href, label }) => {
        const isActive = shown === href || shown.startsWith(`${href}/`)
        const isPending = pending === href && pathname !== href
        return (
          <Link
            key={href}
            href={href}
            prefetch
            onClick={() => {
              if (pathname !== href) setPending(href)
            }}
            aria-current={isActive ? 'page' : undefined}
            className={`${linkClass} ${isActive ? activeClass : idleClass} ${
              isPending ? pendingClass : ''
            }`}
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
