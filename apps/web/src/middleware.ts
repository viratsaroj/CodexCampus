import { NextResponse, type NextRequest } from 'next/server'
import { createMiddlewareClient } from '@/lib/supabase/middleware'

/**
 * Rewrite /@handle → /handle so the filesystem route (profile)/[profileHandle] serves it.
 * This preserves the /@handle URL in the browser while routing to the correct page.
 */
function rewriteAtHandle(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl
  const atMatch = pathname.match(/^\/@([a-z0-9][a-z0-9\-]*[a-z0-9]|[a-z0-9]{1,2})(\/.*)?$/i)
  if (atMatch) {
    const profileHandle = atMatch[1]!
    const rest = atMatch[2] ?? ''
    const url = request.nextUrl.clone()
    url.pathname = `/${profileHandle}${rest}`
    return NextResponse.rewrite(url)
  }
  return null
}

/**
 * Protected routes — any route matching these patterns requires authentication.
 * Unauthenticated users are redirected to /auth/login.
 */
const PROTECTED_ROUTES = ['/dashboard', '/settings']

/**
 * Routes only accessible to unauthenticated users.
 * Authenticated users are redirected to /dashboard.
 */
const AUTH_ROUTES = ['/auth/login', '/auth/signup']

function matchesProtected(pathname: string): boolean {
  return PROTECTED_ROUTES.some((route) => pathname.startsWith(route))
}

function matchesAuthOnly(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname.startsWith(route))
}

export async function middleware(request: NextRequest) {
  // Handle /@handle rewrites before auth checks
  const rewrite = rewriteAtHandle(request)
  if (rewrite) return rewrite

  const { supabase, supabaseResponse } = createMiddlewareClient(request)

  // Refresh the session — this is required for Server Components to read auth state.
  // IMPORTANT: do not remove this call.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Redirect unauthenticated users away from protected routes
  if (matchesProtected(pathname) && !user) {
    const redirectUrl = new URL('/auth/login', request.url)
    redirectUrl.searchParams.set('redirectTo', pathname)
    return NextResponse.redirect(redirectUrl)
  }

  // Redirect authenticated users away from auth-only routes
  if (matchesAuthOnly(pathname) && user) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Match all request paths EXCEPT:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - api routes (they handle their own auth)
     * - public assets
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
