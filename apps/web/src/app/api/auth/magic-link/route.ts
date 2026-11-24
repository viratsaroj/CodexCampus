import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { authLimiter, rateLimitHeaders } from '@/lib/rate-limit'

/**
 * POST /api/auth/magic-link
 *
 * Sends a Supabase OTP magic-link email.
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

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${process.env['NEXT_PUBLIC_APP_URL']}/auth/callback`,
      shouldCreateUser: true,
    },
  })

  if (error) {
    console.error('[api/auth/magic-link] error:', error.message)
    // Return 200 to prevent email enumeration — always appear to succeed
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
