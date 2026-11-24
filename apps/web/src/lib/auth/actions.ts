'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resend, EMAIL_FROM, EMAIL_REPLY_TO } from '@/lib/email/resend'
import { magicLinkEmail } from '@/lib/email/templates/magic-link'

/**
 * Resolved app origin — evaluated at request time (inside functions) so
 * VERCEL_URL is available as a runtime env var on Vercel serverless.
 */
function getAppUrl(): string {
  return (
    process.env['NEXT_PUBLIC_APP_URL'] ??
    (process.env['VERCEL_URL'] ? `https://${process.env['VERCEL_URL']}` : 'https://codexcampus.com')
  )
}

/**
 * Server Action: Initiate GitHub OAuth flow.
 * Redirects to Supabase Auth → GitHub → /auth/callback.
 */
export async function signInWithGitHub() {
  const supabase = await createClient()
  const appUrl = getAppUrl()

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: `${appUrl}/auth/callback`,
      scopes: 'read:user user:email',
    },
  })

  if (error || !data.url) {
    redirect('/auth/login?error=oauth_failed')
  }

  redirect(data.url)
}

/**
 * Server Action: Initiate Google OAuth flow.
 */
export async function signInWithGoogle() {
  const supabase = await createClient()
  const appUrl = getAppUrl()

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${appUrl}/auth/callback`,
    },
  })

  if (error || !data.url) {
    redirect('/auth/login?error=oauth_failed')
  }

  redirect(data.url)
}

/**
 * Server Action: Send email magic-link via Resend (not Supabase email).
 *
 * Uses admin.generateLink() to get the token, then sends a branded email
 * from noreply@codexcampus.com via Resend.
 *
 * Returns an error string on failure (for client-side display), or null on success.
 */
export async function signInWithEmail(
  _prevState: string | null,
  formData: FormData,
): Promise<string | null> {
  const email = formData.get('email')
  const appUrl = getAppUrl()

  if (typeof email !== 'string' || !email.includes('@')) {
    return 'Please enter a valid email address.'
  }

  const serviceKey = process.env['SUPABASE_SERVICE_ROLE_KEY']

  if (serviceKey) {
    // ── Path A: Admin generateLink → custom Resend email ──────────────────
    // Used in production when SUPABASE_SERVICE_ROLE_KEY is set.
    // Completely bypasses Supabase's built-in email sending.
    try {
      const { createAdminClient } = await import('@/lib/supabase/admin')
      const admin = createAdminClient()
      const { data, error } = await admin.auth.admin.generateLink({
        type: 'magiclink',
        email,
        options: { redirectTo: `${appUrl}/auth/callback` },
      })

      if (error || !data?.properties?.action_link) {
        console.error('[auth] generateLink error:', error?.message)
        return 'Failed to send magic link. Please try again.'
      }

      const { error: sendError } = await resend.emails.send({
        from: EMAIL_FROM,
        replyTo: EMAIL_REPLY_TO,
        to: email,
        subject: 'Your CodexCampus sign-in link',
        html: magicLinkEmail({ url: data.properties.action_link, appUrl }),
      })

      if (sendError) {
        console.error('[auth] resend error:', sendError)
        return 'Failed to send magic link. Please try again.'
      }

      return null
    } catch (err) {
      console.error('[auth] admin path error:', err)
      return 'Failed to send magic link. Please try again.'
    }
  }

  // ── Path B: Supabase signInWithOtp fallback ────────────────────────────
  // Used when SUPABASE_SERVICE_ROLE_KEY is not yet configured.
  // Supabase sends the email natively (from their domain).
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${appUrl}/auth/callback`,
      shouldCreateUser: true,
    },
  })

  if (error) {
    console.error('[auth] signInWithOtp error:', error.message)
    return 'Failed to send magic link. Please try again.'
  }

  return null
}

/**
 * Server Action: Sign out the current user.
 */
export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}
