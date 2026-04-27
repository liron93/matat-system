import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { LoginForm } from './LoginForm'

export default async function LoginPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect('/dashboard')

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <span className="text-3xl font-bold text-blue-600">MATAT</span>
          <p className="mt-1 text-sm text-gray-500">פורטל לקוחות</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          <h1 className="text-xl font-semibold text-gray-900 mb-6">כניסה לחשבון</h1>
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          בעיות בכניסה? צרו קשר עם הצוות שלנו
        </p>
      </div>
    </main>
  )
}
