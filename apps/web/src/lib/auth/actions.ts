'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

/**
 * Server Action: Initiate GitHub OAuth flow.
 * Redirects to Supabase Auth → GitHub → /auth/callback.
 */
export async function signInWithGitHub() {
  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: `${process.env['NEXT_PUBLIC_APP_URL']}/auth/callback`,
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
      redirectTo: `${process.env['NEXT_PUBLIC_APP_URL']}/auth/callback`,
    },
  })

  if (error || !data.url) {
    redirect('/auth/login?error=oauth_failed')
  }

  redirect(data.url)
}

/**
 * Server Action: Send email magic-link.
 * Returns an error string on failure (for client-side display).
 */
export async function signInWithEmail(
  _prevState: string | null,
  formData: FormData,
): Promise<string | null> {
  const email = formData.get('email')

  if (typeof email !== 'string' || !email.includes('@')) {
    return 'Please enter a valid email address.'
  }

  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${process.env['NEXT_PUBLIC_APP_URL']}/auth/callback`,
      shouldCreateUser: true,
    },
  })

  if (error) {
    // Don't leak internal Supabase error messages to the client
    console.error('[auth] magic-link error:', error.message)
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
