import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { NavLinks } from './NavLinks'
import { signOut } from '@/app/actions/auth'

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: clientRow } = await supabase
    .from('clients')
    .select('name, company_name')
    .eq('auth_user_id', user.id)
    .single()
  const client = clientRow as { name: string; company_name: string | null } | null

  const displayName = client?.name ?? user.email ?? ''

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top navigation */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          {/* Brand — appears on the right in RTL */}
          <div className="flex items-center gap-3">
            <span className="text-lg font-bold text-blue-600">MATAT</span>
            {client?.company_name && (
              <>
                <span className="text-gray-300">|</span>
                <span className="text-sm text-gray-500 hidden sm:block">
                  {client.company_name}
                </span>
              </>
            )}
          </div>

          {/* Nav links — center */}
          <NavLinks />

          {/* User + sign out — appears on the left in RTL */}
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500 hidden sm:block">
              שלום, {displayName}
            </span>
            <form action={signOut}>
              <button
                type="submit"
                className="text-sm text-gray-500 hover:text-gray-900 transition-colors"
              >
                יציאה
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Page content */}
      <main className="max-w-5xl mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  )
}
