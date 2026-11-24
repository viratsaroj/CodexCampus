import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resend, EMAIL_FROM, EMAIL_REPLY_TO } from '@/lib/email/resend'
import { magicLinkEmail } from '@/lib/email/templates/magic-link'
import { authLimiter, rateLimitHeaders } from '@/lib/rate-limit'

/** Evaluated at request time so VERCEL_URL is available as a runtime env var. */
function getAppUrl(): string {
  return (
    process.env['NEXT_PUBLIC_APP_URL'] ??
    (process.env['VERCEL_URL'] ? `https://${process.env['VERCEL_URL']}` : 'https://codexcampus.com')
  )
}

/**
 * POST /api/auth/magic-link
 *
 * Generates a Supabase magic-link token via the Admin API, then sends
 * the sign-in email ourselves via Resend (from noreply@codexcampus.com).
 * This completely bypasses Supabase's built-in email sending.
 *
 * Rate-limited: 10 requests per minute per IP.
 *
 * Body: { email: string }
 */
export async function POST(request: NextRequest) {
  // Rate limit
  const limitResult = authLimiter.check(request)
  if (!limitResult.success) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait before trying again.' },
      { status: 429, headers: rateLimitHeaders(limitResult) },
    )
  }

  let email: string
  try {
    const body = (await request.json()) as { email?: unknown }
    if (typeof body.email !== 'string' || !body.email.includes('@')) {
      return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 })
    }
    email = body.email.toLowerCase().trim()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const appUrl = getAppUrl()
  const serviceKey = process.env['SUPABASE_SERVICE_ROLE_KEY']

  if (serviceKey) {
    // ── Path A: Admin generateLink → custom Resend email ──────────────────
    try {
      const { createAdminClient } = await import('@/lib/supabase/admin')
      const admin = createAdminClient()
      const { data, error } = await admin.auth.admin.generateLink({
        type: 'magiclink',
        email,
        options: { redirectTo: `${appUrl}/auth/callback` },
      })

      if (error || !data?.properties?.action_link) {
        console.error('[api/auth/magic-link] generateLink error:', error?.message)
        return NextResponse.json(
          { message: 'If that email exists, a magic link has been sent.' },
          { status: 200, headers: rateLimitHeaders(limitResult) },
        )
      }

      const { error: sendError } = await resend.emails.send({
        from: EMAIL_FROM,
        replyTo: EMAIL_REPLY_TO,
        to: email,
        subject: 'Your CodexCampus sign-in link',
        html: magicLinkEmail({ url: data.properties.action_link, appUrl }),
      })

      if (sendError) {
        console.error('[api/auth/magic-link] resend error:', sendError)
      }

      return NextResponse.json(
        { message: 'Magic link sent. Check your email.' },
        { status: 200, headers: rateLimitHeaders(limitResult) },
      )
    } catch (err) {
      console.error('[api/auth/magic-link] admin path error:', err)
      return NextResponse.json(
        { message: 'If that email exists, a magic link has been sent.' },
        { status: 200, headers: rateLimitHeaders(limitResult) },
      )
    }
  }

  // ── Path B: Supabase signInWithOtp fallback ────────────────────────────
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${appUrl}/auth/callback`,
      shouldCreateUser: true,
    },
  })

  if (error) {
    console.error('[api/auth/magic-link] signInWithOtp error:', error.message)
  }

  return NextResponse.json(
    { message: 'Magic link sent. Check your email.' },
    { status: 200, headers: rateLimitHeaders(limitResult) },
  )
}
