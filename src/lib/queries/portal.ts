import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Client, Project } from '@/types/database'

export const getAuthUser = cache(async () => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
})

export const getPortalClient = cache(async () => {
  const user = await getAuthUser()
  if (!user) return null
  const supabase = await createClient()
  const { data } = await supabase
    .from('clients')
    .select('id, name, company_name, email, phone')
    .eq('auth_user_id', user.id)
    .single()
  return data as Pick<Client, 'id' | 'name' | 'company_name' | 'email' | 'phone'> | null
})

export const getPortalProject = cache(async (clientId: string) => {
  const supabase = await createClient()
  const { data } = await supabase
    .from('projects')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  return data as Project | null
})
