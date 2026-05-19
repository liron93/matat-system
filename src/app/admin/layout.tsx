import { redirect } from 'next/navigation'
import Link from 'next/link'
import { signOut } from '@/app/actions/auth'
import { getAdminSession, NAV_ITEMS, ROLE_LABEL } from '@/lib/admin-session'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getAdminSession()
  if (!session) redirect('/login')

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(session.role))

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Admin top bar */}
      <header className="bg-gray-900 text-white sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-lg font-bold text-white">MATAT</span>
            <span className="rounded bg-blue-600 px-2 py-0.5 text-xs font-semibold">
              Admin
            </span>
          </div>

          {/* Nav */}
          <nav className="flex items-center gap-0.5 overflow-x-auto">
            {visibleNav.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white transition-colors whitespace-nowrap"
              >
                {label}
              </Link>
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-xs text-gray-400">{session.email}</span>
              <span className="text-xs text-blue-400 font-medium">
                {ROLE_LABEL[session.role]}
              </span>
            </div>
            <form action={signOut}>
              <button
                type="submit"
                className="text-sm text-gray-400 hover:text-white transition-colors"
              >
                יציאה
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">{children}</main>
    </div>
  )
}
