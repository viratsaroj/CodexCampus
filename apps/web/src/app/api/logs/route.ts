import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { apiLimiter, rateLimitHeaders } from '@/lib/rate-limit'
import { scoreRubric } from '@/lib/logs/rubric'
import type { Json } from '@/types/database'

const promptPairSchema = z.object({
  prompt: z.string().min(1).max(5000),
  response: z.string().min(1).max(10000),
})

const createLogSchema = z.object({
  projectId: z.string().uuid().nullable().optional(),
  title: z.string().min(5).max(150),
  bugDescription: z.string().min(20).max(5000),
  initialHypothesis: z.string().min(20).max(5000),
  promptTrail: z.array(promptPairSchema).min(1, 'At least one prompt+response pair is required'),
  rootCause: z.string().min(50).max(10000),
  commitHash: z
    .string()
    .regex(/^[0-9a-f]{7,40}$/i, 'Must be a valid git commit hash')
    .nullable()
    .optional(),
  diffUrl: z.string().url().nullable().optional(),
  isPublished: z.boolean().default(false),
})

/**
 * POST /api/logs
 *
 * Creates a new Comprehension Log.
 * If isPublished=true, runs the rubric scorer and potentially awards Level 5 badge.
 */
export async function POST(request: NextRequest) {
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

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 })
  }

  const parsed = createLogSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten() },
      { status: 422 },
    )
  }

  const data = parsed.data

  // Run rubric scorer
  const rubricResult = scoreRubric({
    title: data.title,
    bugDescription: data.bugDescription,
    initialHypothesis: data.initialHypothesis,
    promptTrail: data.promptTrail,
    rootCause: data.rootCause,
    commitHash: data.commitHash ?? null,
  })

  const { data: log, error } = await supabase
    .from('comprehension_logs')
    .insert({
      user_id: user.id,
      project_id: data.projectId ?? null,
      title: data.title,
      bug_description: data.bugDescription,
      initial_hypothesis: data.initialHypothesis,
      prompt_trail: data.promptTrail as unknown as Json,
      root_cause: data.rootCause,
      commit_hash: data.commitHash ?? null,
      diff_url: data.diffUrl ?? null,
      rubric_score: rubricResult.score,
      is_published: data.isPublished,
    })
    .select('id')
    .single()

  if (error || !log) {
    console.error('[POST /api/logs]', error?.message)
    return NextResponse.json({ error: 'Failed to create log.' }, { status: 500 })
  }

  // Award Level 5 badge if published and passes rubric
  if (data.isPublished && rubricResult.passesThreshold) {
    await supabase.from('user_badges').upsert(
      {
        user_id: user.id,
        verification_tier: 5,
        badge_type: 'ai_comprehender',
        log_id: log.id,
        metadata: { rubric_score: rubricResult.score } as unknown as Json,
      },
      { onConflict: 'user_id,verification_tier,log_id', ignoreDuplicates: true },
    )
  }

  return NextResponse.json(
    {
      logId: log.id,
      rubricScore: rubricResult.score,
      passesThreshold: rubricResult.passesThreshold,
    },
    { status: 201, headers: rateLimitHeaders(limitResult) },
  )
}
