import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { apiLimiter, rateLimitHeaders } from '@/lib/rate-limit'

/**
 * GET /api/github/repos
 *
 * Fetches the authenticated user's public GitHub repositories
 * using the GitHub OAuth access token stored in the Supabase session.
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

  // Always use getUser() for auth — getSession() reads from local storage
  // and can return stale or tampered data.
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  }

  // provider_token is only on the session object — safe to use getSession()
  // for data retrieval after auth is verified via getUser() above.
  const {
    data: { session },
  } = await supabase.auth.getSession()

  // Only GitHub provider tokens have repo access
  const providerToken = session?.provider_token ?? null
  if (!providerToken) {
    return NextResponse.json(
      { error: 'No GitHub token available. Please sign in with GitHub to import repositories.' },
      { status: 400 },
    )
  }

  try {
    const response = await fetch(
      'https://api.github.com/user/repos?sort=updated&per_page=100&type=owner',
      {
        headers: {
          Authorization: `Bearer ${providerToken}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
    )

    if (!response.ok) {
      console.error('[api/github/repos] GitHub API error:', response.status)
      return NextResponse.json({ error: 'Failed to fetch GitHub repositories.' }, { status: 502 })
    }

    const repos = (await response.json()) as Array<{
      id: number
      name: string
      full_name: string
      description: string | null
      html_url: string
      homepage: string | null
      topics: string[]
      language: string | null
      private: boolean
      stargazers_count: number
      updated_at: string
    }>

    // Filter out private repos and format for the UI
    const publicRepos = repos
      .filter((r) => !r.private)
      .map((r) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        description: r.description,
        repoUrl: r.html_url,
        liveUrl: r.homepage ?? null,
        topics: r.topics,
        primaryLanguage: r.language,
        stars: r.stargazers_count,
        updatedAt: r.updated_at,
      }))

    return NextResponse.json(
      { repos: publicRepos },
      { status: 200, headers: rateLimitHeaders(limitResult) },
    )
  } catch (err) {
    console.error('[api/github/repos] unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}
