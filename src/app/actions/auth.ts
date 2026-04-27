'use server'

import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminSupabase } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'

async function checkIsAdmin(userId: string): Promise<boolean> {
  const admin = createAdminSupabase(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
  const { data } = await admin
    .from('admins')
    .select('id')
    .eq('auth_user_id', userId)
    .maybeSingle()
  return !!data
}

export async function signIn(formData: FormData): Promise<{ error: string }> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return { error: 'האימייל או הסיסמה שגויים. נסה שוב.' }
  }

  const admin = await checkIsAdmin(data.user.id)
  redirect(admin ? '/admin/projects' : '/dashboard')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
