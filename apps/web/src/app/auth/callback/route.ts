import { createClient } from '@/lib/supabase/server'
import { resend, EMAIL_FROM } from '@/lib/email/resend'
import { welcomeEmail } from '@/lib/email/templates/welcome'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'

function getAppUrl(): string {
  return (
    process.env['NEXT_PUBLIC_APP_URL'] ??
    (process.env['VERCEL_URL'] ? `https://${process.env['VERCEL_URL']}` : 'https://codexcampus.com')
  )
}

/**
 * GET /auth/callback
 *
 * Handles the Supabase Auth PKCE code exchange after OAuth redirect
 * or magic-link click. Exchanges the `code` param for a session,
 * then redirects to the originally requested page or /dashboard.
 *
 * On first sign-up, sends a branded welcome email via Resend.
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

  // Detect new sign-ups and send a welcome email (fire-and-forget — never blocks redirect)
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user?.email) {
      const createdAt = new Date(user.created_at).getTime()
      const lastSignIn = user.last_sign_in_at ? new Date(user.last_sign_in_at).getTime() : 0
      const isNewUser = Math.abs(createdAt - lastSignIn) < 10_000 // within 10 seconds = first login

      if (isNewUser) {
        // Derive a first name from user_metadata (GitHub/Google OAuth) or leave undefined
        const name =
          (user.user_metadata?.['full_name'] as string | undefined) ??
          (user.user_metadata?.['name'] as string | undefined) ??
          null

        await resend.emails.send({
          from: EMAIL_FROM,
          to: user.email,
          subject: 'Welcome to CodexCampus 🎉',
          html: welcomeEmail({ appUrl: getAppUrl(), name }),
        })
      }
    }
  } catch (welcomeErr) {
    // Never let a welcome email failure break the auth flow
    console.error('[auth/callback] welcome email error:', welcomeErr)
  }

  // Successful exchange — redirect to intended destination
  return Response.redirect(`${origin}${redirectTo}`)
}
