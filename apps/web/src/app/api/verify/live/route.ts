import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { verifyLimiter, rateLimitHeaders } from '@/lib/rate-limit'
import { fetchWithTimeout, parseMetaTag } from '@/lib/verify/live-url'

const verifySchema = z.object({
  projectId: z.string().uuid(),
})

/**
 * POST /api/verify/live
 *
 * Verifies a project's live URL:
 * 1. Checks HTTP 200 response
 * 2. Optionally checks for <meta name="codexcampus-verified" content="{handle}">
 * 3. On success, upgrades verification_level to 3
 *
 * Rate-limited: 5 req/min per IP (prevent abuse against external URLs).
 */
export async function POST(request: NextRequest) {
  const limitResult = verifyLimiter.check(request)
  if (!limitResult.success) {
    return NextResponse.json(
      { error: 'Too many verification requests. Please wait.' },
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

  const parsed = verifySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'projectId must be a valid UUID.' }, { status: 422 })
  }

  // Fetch project — owner only (RLS enforces this, plus explicit user_id check)
  const { data: project } = await supabase
    .from('projects')
    .select('id, live_url, verification_level, user_id')
    .eq('id', parsed.data.projectId)
    .eq('user_id', user.id)
    .single()

  if (!project) {
    return NextResponse.json({ error: 'Project not found.' }, { status: 404 })
  }

  if (!project.live_url) {
    return NextResponse.json({ error: 'This project has no live URL to verify.' }, { status: 400 })
  }

  // Fetch the profile handle for meta-tag check
  const { data: profile } = await supabase
    .from('profiles')
    .select('handle')
    .eq('id', user.id)
    .single()

  // --- Perform the live URL check ---
  let checkPassed = false
  let metaTagFound = false
  let statusCode: number | null = null
  let errorMessage: string | null = null

  try {
    const response = await fetchWithTimeout(project.live_url, 10_000)
    statusCode = response.status
    checkPassed = response.ok // HTTP 2xx

    if (checkPassed) {
      // Check for meta-tag only on HTML responses to avoid binary body issues
      const contentType = response.headers.get('content-type') ?? ''
      if (contentType.includes('text/html') && profile?.handle) {
        const html = await response.text()
        // Guard against oversized responses
        const truncated = html.slice(0, 65536)
        metaTagFound = parseMetaTag(truncated, profile.handle)
      }
    } else {
      errorMessage = `Live URL returned HTTP ${statusCode}.`
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      errorMessage = 'Live URL check timed out after 10 seconds.'
    } else {
      errorMessage = 'Could not reach the live URL. Check it is publicly accessible.'
    }
  }

  if (!checkPassed) {
    return NextResponse.json(
      {
        verified: false,
        statusCode,
        metaTagFound: false,
        error: errorMessage,
      },
      { status: 200, headers: rateLimitHeaders(limitResult) },
    )
  }

  // Upgrade verification level to 3
  await supabase
    .from('projects')
    .update({
      verification_level: Math.max(project.verification_level, 3),
      live_check_at: new Date().toISOString(),
      live_check_status: 'ok',
    })
    .eq('id', project.id)
    .eq('user_id', user.id)

  // Award Level 3 badge (idempotent)
  await supabase.from('user_badges').upsert(
    {
      user_id: user.id,
      verification_tier: 3,
      badge_type: 'live_url',
      project_id: project.id,
    },
    { onConflict: 'user_id,verification_tier,project_id', ignoreDuplicates: true },
  )

  return NextResponse.json(
    { verified: true, statusCode, metaTagFound, error: null },
    { status: 200, headers: rateLimitHeaders(limitResult) },
  )
}
