import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { apiLimiter, rateLimitHeaders } from '@/lib/rate-limit'

/**
 * GET /api/export
 *
 * Returns a JSON export of all user data: profile, projects, logs, badges.
 * GDPR/CCPA data portability endpoint.
 */
export async function GET(request: NextRequest) {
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

  const [profileResult, projectsResult, logsResult, badgesResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('projects').select('*').eq('user_id', user.id),
    supabase.from('comprehension_logs').select('*').eq('user_id', user.id),
    supabase.from('user_badges').select('*').eq('user_id', user.id),
  ])

  const exportData = {
    exportedAt: new Date().toISOString(),
    userId: user.id,
    email: user.email,
    profile: profileResult.data,
    projects: projectsResult.data ?? [],
    comprehensionLogs: logsResult.data ?? [],
    badges: badgesResult.data ?? [],
  }

  const json = JSON.stringify(exportData, null, 2)

  return new Response(json, {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="codexcampus-export-${user.id.slice(0, 8)}.json"`,
      ...rateLimitHeaders(limitResult),
    },
  })
}
