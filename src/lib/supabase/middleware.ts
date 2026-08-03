import { createServerClient } from '@supabase/ssr'
import { createClient as createAdminSupabase, type SupabaseClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/database'
import type { AdminRole } from '@/lib/admin-roles'
import {
  ADMIN_HEADER,
  USER_HEADER,
  signPayload,
  type AdminHeaderPayload,
} from '@/lib/session-headers'

/**
 * Module-level admin client. Creating a fresh Supabase client on every request
 * meant re-parsing config and rebuilding a fetch stack per navigation. There is
 * no per-request state on it (no session persistence, no token refresh), so it
 * is safe to share for the lifetime of the isolate.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let adminClient: SupabaseClient<any> | null = null

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getAdminClient(): SupabaseClient<any> {
  if (!adminClient) {
    adminClient = createAdminSupabase(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
  }
  return adminClient
}

/**
 * Look up the admin row for a user, including the team members a team_lead
 * oversees. The result is forwarded to the page as a signed header so
 * getAdminSession() doesn't have to run these same queries again.
 */
async function loadAdmin(userId: string): Promise<AdminHeaderPayload | null> {
  const db = getAdminClient()

  const { data } = await db
    .from('admins')
    .select('id, email, role, worker_name')
    .eq('auth_user_id', userId)
    .maybeSingle() as {
      data: { id: string; email: string; role: string; worker_name: string | null } | null
    }

  if (!data) return null

  let team_member_names: string[] = []
  if (data.role === 'team_lead') {
    const { data: members } = await db
      .from('admins')
      .select('worker_name')
      .eq('team_lead_id', data.id)
      .not('worker_name', 'is', null) as { data: { worker_name: string | null }[] | null }

    team_member_names = (members ?? [])
      .map((m) => m.worker_name)
      .filter(Boolean) as string[]
  }

  return {
    id: data.id,
    email: data.email,
    role: data.role as AdminRole,
    worker_name: data.worker_name,
    team_member_names,
  }
}

/** Carries any Set-Cookie instructions from one response onto another. */
function copyCookies(from: NextResponse, to: NextResponse): NextResponse {
  from.cookies.getAll().forEach((cookie) => to.cookies.set(cookie))
  return to
}

export async function updateSession(request: NextRequest) {
  // Start from the incoming headers, stripping any client-supplied values for
  // our internal headers so they can never be injected from the outside.
  const requestHeaders = new Headers(request.headers)
  requestHeaders.delete(USER_HEADER)
  requestHeaders.delete(ADMIN_HEADER)

  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request: { headers: requestHeaders },
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Public paths — no auth needed
  const isPublicPath =
    pathname.startsWith('/login') ||
    pathname.startsWith('/launch-approval/') ||
    pathname.startsWith('/api/launch-approval/') ||
    pathname.startsWith('/api/webhooks') ||
    pathname.startsWith('/api/cron') ||
    pathname.startsWith('/api/setup-admin') ||
    pathname === '/'

  // 1. Not logged in → redirect to login (except public paths)
  if (!user && !isPublicPath) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return copyCookies(supabaseResponse, NextResponse.redirect(url))
  }

  if (user) {
    const signedUser = await signPayload({ id: user.id, email: user.email ?? null })
    if (signedUser) requestHeaders.set(USER_HEADER, signedUser)

    // Resolve the admin row for /admin routes (needed to guard them anyway).
    // Portal pages never read the admin session, so we skip the lookup there.
    if (pathname.startsWith('/admin')) {
      const admin = await loadAdmin(user.id)

      if (!admin) {
        const url = request.nextUrl.clone()
        url.pathname = '/dashboard'
        return copyCookies(supabaseResponse, NextResponse.redirect(url))
      }

      const signedAdmin = await signPayload(admin)
      if (signedAdmin) requestHeaders.set(ADMIN_HEADER, signedAdmin)
    }
  }

  // Rebuild the response so the headers set above are actually attached.
  return copyCookies(
    supabaseResponse,
    NextResponse.next({ request: { headers: requestHeaders } })
  )
}
