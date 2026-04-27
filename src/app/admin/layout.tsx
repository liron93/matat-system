import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { signOut } from '@/app/actions/auth'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Verify user is in admins table (middleware already checks this,
  // but we double-check here so the layout never renders for non-admins)
  const adminDb = createAdminClient()
  const { data: adminRecord } = await adminDb
    .from('admins')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (!adminRecord) redirect('/dashboard')

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Admin top bar */}
      <header className="bg-gray-900 text-white sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <span className="text-lg font-bold text-white">MATAT</span>
            <span className="rounded bg-blue-600 px-2 py-0.5 text-xs font-semibold">
              Admin
            </span>
          </div>

          {/* Nav */}
          <nav className="flex items-center gap-0.5">
            {[
              { href: '/admin/projects', label: 'פרויקטים' },
              { href: '/admin/checklist', label: 'צ׳קליסט' },
              { href: '/admin/kanban', label: 'קנבאן' },
              { href: '/admin/reports', label: 'דוחות' },
              { href: '/admin/workers', label: 'עובדים' },
              { href: '/admin/clients', label: 'לקוחות' },
              { href: '/admin/emails', label: 'מיילים' },
              { href: '/admin/faq', label: 'FAQ' },
              { href: '/admin/tutorials', label: 'סרטונים' },
              { href: '/admin/figma', label: 'Figma' },
              { href: '/admin/settings', label: 'הגדרות' },
            ].map(({ href, label }) => (
              <Link key={href} href={href}
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white transition-colors">
                {label}
              </Link>
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400 hidden sm:block">
              {user.email}
            </span>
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
