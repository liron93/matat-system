import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    /**
     * Everything except Next.js internals and static image assets. The image
     * exclusion keeps auth work off /public asset requests.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    /**
     * Protected areas are matched unconditionally, so a path crafted to look
     * like a static asset (e.g. /admin/projects/x.png, which a dynamic [id]
     * segment would still resolve) cannot skip the middleware. Server Actions
     * POST to the current URL and are not stopped by a layout redirect, so this
     * matters for writes as well as page renders.
     */
    '/admin/:path*',
    '/api/:path*',
  ],
}
