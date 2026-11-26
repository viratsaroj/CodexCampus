import { NextResponse, type NextRequest } from 'next/server'
import { after } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { apiLimiter, rateLimitHeaders } from '@/lib/rate-limit'
import { detectTechStack, calculateAuthorshipPercentage } from '@/lib/github/stack-detection'

const importSchema = z.object({
  repoId: z.number().int().positive(),
  repoName: z.string().min(1).max(100),
  fullName: z.string().min(1), // owner/repo
  description: z.string().max(1000).nullable().optional(),
  repoUrl: z.string().url(),
  liveUrl: z.string().url().nullable().optional(),
  topics: z.array(z.string()).default([]),
})

/**
 * POST /api/github/import
 *
 * Imports a GitHub repository as a project.
 * 1. Fetches repo languages from GitHub API
 * 2. Detects tech stack from languages + topics
 * 3. Creates a projects row (verification_level = 1)
 * 4. Async: fires commit authorship check to upgrade to level 2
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

  // getUser() validates the JWT against the Supabase server on every request —
  // unlike getSession() which only reads from local storage and can be stale.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  }

  // provider_token is only available on the session object; fetch it separately
  const {
    data: { session },
  } = await supabase.auth.getSession()
  const providerToken = session?.provider_token ?? null

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 })
  }

  const parsed = importSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten() },
      { status: 422 },
    )
  }

  const { repoId, repoName, fullName, description, repoUrl, liveUrl, topics } = parsed.data

  // Fetch languages from GitHub API
  let languagesMap: Record<string, number> = {}
  if (providerToken) {
    try {
      const langRes = await fetch(`https://api.github.com/repos/${fullName}/languages`, {
        headers: {
          Authorization: `Bearer ${providerToken}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      })
      if (langRes.ok) languagesMap = (await langRes.json()) as Record<string, number>
    } catch {
      /* silent — stack detection falls back to topics only */
    }
  }

  const techStacks = detectTechStack(languagesMap, topics)

  // Check for duplicate import (same user + same github_repo_id)
  const { data: existing } = await supabase
    .from('projects')
    .select('id')
    .eq('user_id', user.id)
    .eq('github_repo_id', repoId)
    .single()

  if (existing) {
    return NextResponse.json(
      { error: 'This repository has already been imported.' },
      { status: 409 },
    )
  }

  // Create the project (Level 1 — account verified)
  const { data: project, error } = await supabase
    .from('projects')
    .insert({
      user_id: user.id,
      title: repoName,
      description: description ?? null,
      repo_url: repoUrl,
      live_url: liveUrl ?? null,
      tech_stacks: techStacks,
      verification_level: 1,
      github_repo_id: repoId,
    })
    .select('id')
    .single()

  if (error || !project) {
    console.error('[api/github/import] insert error:', error?.message)
    return NextResponse.json({ error: 'Failed to import repository.' }, { status: 500 })
  }

  // Award Level 1 badge (idempotent)
  await supabase.from('user_badges').upsert(
    {
      user_id: user.id,
      verification_tier: 1,
      badge_type: 'account',
      project_id: project.id,
    },
    { onConflict: 'user_id,verification_tier,project_id', ignoreDuplicates: true },
  )

  // Fire async Level 2 check — runs after the response is sent.
  // Uses next/server `after()` so the function stays alive on Vercel serverless.
  if (providerToken) {
    after(
      checkCommitAuthorship({
        providerToken,
        fullName,
        projectId: project.id,
        userId: user.id,
        githubUserId: user.user_metadata['sub'] as number | undefined,
      }),
    )
  }

  return NextResponse.json(
    { projectId: project.id, techStacks },
    { status: 201, headers: rateLimitHeaders(limitResult) },
  )
}

/** Async Level 2 authorship check — runs after the import response is sent */
async function checkCommitAuthorship({
  providerToken,
  fullName,
  projectId,
  userId,
  githubUserId,
}: {
  providerToken: string
  fullName: string
  projectId: string
  userId: string
  githubUserId: number | undefined
}) {
  if (!githubUserId) return

  // Create a fresh server client inside the after() callback
  const supabase = await createClient()

  try {
    // Fetch last 100 commits from GitHub API
    const res = await fetch(`https://api.github.com/repos/${fullName}/commits?per_page=100`, {
      headers: {
        Authorization: `Bearer ${providerToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    })
    if (!res.ok) return

    const commits = (await res.json()) as Array<{ author?: { id?: number } | null }>
    const percentage = calculateAuthorshipPercentage(commits, githubUserId)

    // Level 2 requires >15% authorship
    if (percentage >= 15) {
      await supabase
        .from('projects')
        .update({ verification_level: 2, commit_authorship: percentage })
        .eq('id', projectId)
        .eq('user_id', userId)

      // Award Level 2 badge
      await supabase.from('user_badges').upsert(
        {
          user_id: userId,
          verification_tier: 2,
          badge_type: 'commit',
          project_id: projectId,
        },
        { onConflict: 'user_id,verification_tier,project_id', ignoreDuplicates: true },
      )
    } else {
      // Record the check result even if not promoted
      await supabase
        .from('projects')
        .update({ commit_authorship: percentage })
        .eq('id', projectId)
        .eq('user_id', userId)
    }
  } catch (err) {
    console.error('[checkCommitAuthorship] error:', err)
  }
}
