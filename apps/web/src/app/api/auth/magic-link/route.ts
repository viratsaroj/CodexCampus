import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { resend, EMAIL_FROM, EMAIL_REPLY_TO } from '@/lib/email/resend'
import { magicLinkEmail } from '@/lib/email/templates/magic-link'
import { authLimiter, rateLimitHeaders } from '@/lib/rate-limit'

/** Resolved app origin — always absolute, never localhost in production. */
const APP_URL =
  process.env['NEXT_PUBLIC_APP_URL'] ??
  (process.env['VERCEL_URL'] ? `https://${process.env['VERCEL_URL']}` : 'https://codexcampus.com')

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

  // Generate a magic-link token using the service role (bypasses Supabase email)
  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
    options: {
      redirectTo: `${APP_URL}/auth/callback`,
    },
  })

  if (error || !data?.properties?.action_link) {
    console.error('[api/auth/magic-link] generateLink error:', error?.message)
    // Always return 200 — prevents email enumeration
    return NextResponse.json(
      { message: 'If that email exists, a magic link has been sent.' },
      { status: 200, headers: rateLimitHeaders(limitResult) },
    )
  }

  // Send the email ourselves via Resend
  const { error: sendError } = await resend.emails.send({
    from: EMAIL_FROM,
    replyTo: EMAIL_REPLY_TO,
    to: email,
    subject: 'Your CodexCampus sign-in link',
    html: magicLinkEmail({ url: data.properties.action_link, appUrl: APP_URL }),
  })

  if (sendError) {
    console.error('[api/auth/magic-link] resend error:', sendError)
    return NextResponse.json(
      { message: 'If that email exists, a magic link has been sent.' },
      { status: 200, headers: rateLimitHeaders(limitResult) },
    )
  }

  return NextResponse.json(
    { message: 'Magic link sent. Check your email.' },
    { status: 200, headers: rateLimitHeaders(limitResult) },
  )
}
