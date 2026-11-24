'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { resend, EMAIL_FROM, EMAIL_REPLY_TO } from '@/lib/email/resend'
import { magicLinkEmail } from '@/lib/email/templates/magic-link'

/** Resolved app origin — always an absolute URL, never localhost in production. */
const APP_URL =
  process.env['NEXT_PUBLIC_APP_URL'] ??
  (process.env['VERCEL_URL'] ? `https://${process.env['VERCEL_URL']}` : 'https://codexcampus.com')

/**
 * Server Action: Initiate GitHub OAuth flow.
 * Redirects to Supabase Auth → GitHub → /auth/callback.
 */
export async function signInWithGitHub() {
  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: `${APP_URL}/auth/callback`,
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

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${APP_URL}/auth/callback`,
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

  if (typeof email !== 'string' || !email.includes('@')) {
    return 'Please enter a valid email address.'
  }

  // Generate token via admin API (bypasses Supabase's built-in email)
  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
    options: { redirectTo: `${APP_URL}/auth/callback` },
  })

  if (error || !data?.properties?.action_link) {
    console.error('[auth] generateLink error:', error?.message)
    return 'Failed to send magic link. Please try again.'
  }

  // Send branded email via Resend
  const { error: sendError } = await resend.emails.send({
    from: EMAIL_FROM,
    replyTo: EMAIL_REPLY_TO,
    to: email,
    subject: 'Your CodexCampus sign-in link',
    html: magicLinkEmail({ url: data.properties.action_link, appUrl: APP_URL }),
  })

  if (sendError) {
    console.error('[auth] resend error:', sendError)
    return 'Failed to send magic link. Please try again.'
  }

  return null // null means success — UI shows "check your email" state
}

/**
 * Server Action: Sign out the current user.
 */
export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}
