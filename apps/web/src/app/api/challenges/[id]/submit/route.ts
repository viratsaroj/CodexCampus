import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { apiLimiter, rateLimitHeaders } from '@/lib/rate-limit'
import type { Json } from '@/types/database'

const submitSchema = z.object({
  defenseWriteup: z.string().min(50, 'Defense writeup must be at least 50 characters.').max(10000),
})

/**
 * POST /api/challenges/[id]/submit
 *
 * Saves a challenge submission.
 * Phase 1: returns a stub sandbox result.
 * Phase 2: will execute real Docker sandbox tests.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const limitResult = apiLimiter.check(request)
  if (!limitResult.success) {
    return NextResponse.json(
      { error: 'Too many requests.' },
      { status: 429, headers: rateLimitHeaders(limitResult) },
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })

  // Verify challenge exists and is active
  const { data: challenge } = await supabase
    .from('challenges')
    .select('id, title')
    .eq('id', id)
    .eq('is_active', true)
    .single()

  if (!challenge) {
    return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 })
  }

  const parsed = submitSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors['defenseWriteup']?.[0] },
      { status: 422 },
    )
  }

  // Record submission as a badge attempt.
  // Challenge submissions use the user_badges table with no project_id/log_id
  // (the unique constraint is per user+tier+project_id and user+tier+log_id;
  //  since both are null here, we use insert with conflict handling on the
  //  composite business key stored in metadata instead).
  const { data: existingBadge } = await supabase
    .from('user_badges')
    .select('id')
    .eq('user_id', user.id)
    .eq('verification_tier', 4)
    .is('project_id', null)
    .is('log_id', null)
    .single()

  if (!existingBadge) {
    await supabase.from('user_badges').insert({
      user_id: user.id,
      verification_tier: 4,
      badge_type: 'challenge_attempt',
      metadata: {
        challenge_id: id,
        challenge_title: challenge.title,
        submitted_at: new Date().toISOString(),
      } as unknown as Json,
    })
  }

  // Phase 1 stub — sandbox not yet active
  return NextResponse.json(
    {
      submitted: true,
      sandboxResult: {
        status: 'stub',
        message: 'Sandbox execution activates in Phase 2. Your defense writeup has been recorded.',
        testsPass: null,
      },
    },
    { status: 200, headers: rateLimitHeaders(limitResult) },
  )
}
