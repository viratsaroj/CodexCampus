import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { apiLimiter, rateLimitHeaders } from '@/lib/rate-limit'
import type { Database } from '@/types/database'

const privacySchema = z.object({
  isPublic: z.boolean().optional(),
  isRecruiterVisible: z.boolean().optional(),
})

type ProfileUpdate = Database['public']['Tables']['profiles']['Update']

/**
 * PATCH /api/profile/privacy
 * Updates is_public and/or is_recruiter_visible for the authenticated user.
 */
export async function PATCH(request: NextRequest) {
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

  const parsed = privacySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed.' }, { status: 422 })
  }

  const update: ProfileUpdate = {}
  if (parsed.data.isPublic !== undefined) update.is_public = parsed.data.isPublic
  if (parsed.data.isRecruiterVisible !== undefined)
    update.is_recruiter_visible = parsed.data.isRecruiterVisible

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 })
  }

  const { error } = await supabase.from('profiles').update(update).eq('id', user.id)
  if (error) {
    return NextResponse.json({ error: 'Failed to update privacy settings.' }, { status: 500 })
  }

  return NextResponse.json(
    { message: 'Privacy settings updated.' },
    { status: 200, headers: rateLimitHeaders(limitResult) },
  )
}
