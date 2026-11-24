import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'

/**
 * GET /auth/callback
 *
 * Handles the Supabase Auth PKCE code exchange after OAuth redirect
 * or magic-link click. Exchanges the `code` param for a session,
 * then redirects to the originally requested page or /dashboard.
 *
 * Security notes:
 * - `code` is single-use and time-limited (Supabase enforces this)
 * - Session cookie is HttpOnly, Secure, SameSite=Lax (set by @supabase/ssr)
 * - `redirectTo` is validated to be a relative path only (no open redirect)
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const rawRedirectTo = searchParams.get('redirectTo') ?? '/dashboard'

  // Validate redirectTo — only allow relative paths to prevent open redirect
  const redirectTo =
    rawRedirectTo.startsWith('/') && !rawRedirectTo.startsWith('//') ? rawRedirectTo : '/dashboard'

  if (!code) {
    // No code param — this is an invalid callback, redirect to login with error
    redirect('/auth/login?error=no_code')
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    console.error('[auth/callback] code exchange failed:', error.message)
    redirect('/auth/login?error=exchange_failed')
  }

  // Successful exchange — redirect to intended destination
  // Use `origin` to construct an absolute URL for the redirect
  return Response.redirect(`${origin}${redirectTo}`)
}
