import { cache } from 'react'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import type { Client, Project } from '@/types/database'
import {
  USER_HEADER,
  isSessionUser,
  verifyPayload,
  type SessionUser,
} from '@/lib/session-headers'

/**
 * The authenticated user for this request.
 *
 * The middleware already verified the session with Supabase and forwarded the
 * result as a signed, session-bound header, so in the normal case this is a
 * signature check with no network call. Anything unverifiable falls through to
 * an authoritative auth.getUser().
 */
export const getAuthUser = cache(async (): Promise<SessionUser | null> => {
  const headerStore = await headers()

  const forwarded = await verifyPayload<unknown>(headerStore.get(USER_HEADER))
  if (isSessionUser(forwarded)) return forwarded

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  return { id: user.id, email: user.email ?? null }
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
