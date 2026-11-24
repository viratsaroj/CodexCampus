import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { apiLimiter, rateLimitHeaders } from '@/lib/rate-limit'
import type { Database } from '@/types/database'

const patchProfileSchema = z.object({
  handle: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9][a-z0-9\-]*[a-z0-9]$|^[a-z0-9]{1,2}$/)
    .optional(),
  fullName: z.string().max(100).nullable().optional(),
  bio: z.string().max(500).nullable().optional(),
  university: z.string().max(100).nullable().optional(),
  gradYear: z.number().int().min(1950).max(2040).nullable().optional(),
  country: z.string().length(2).nullable().optional().or(z.literal('')),
})

/**
 * PATCH /api/profile
 *
 * Updates the authenticated user's profile.
 * Rate-limited: 60 req/min per IP.
 * RBAC: owner only (enforced via Supabase RLS on UPDATE).
 */
export async function PATCH(request: NextRequest) {
  // Rate limit
  const limitResult = apiLimiter.check(request)
  if (!limitResult.success) {
    return NextResponse.json(
      { error: 'Too many requests.' },
      { status: 429, headers: rateLimitHeaders(limitResult) },
    )
  }

  // Parse body
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const parsed = patchProfileSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  }

  // Map camelCase fields to snake_case DB columns
  type ProfileUpdate = Database['public']['Tables']['profiles']['Update']
  const updatePayload: ProfileUpdate = {}
  if (parsed.data.handle !== undefined) updatePayload.handle = parsed.data.handle
  if (parsed.data.fullName !== undefined) updatePayload.full_name = parsed.data.fullName
  if (parsed.data.bio !== undefined) updatePayload.bio = parsed.data.bio
  if (parsed.data.university !== undefined) updatePayload.university = parsed.data.university
  if (parsed.data.gradYear !== undefined) updatePayload.grad_year = parsed.data.gradYear
  if (parsed.data.country !== undefined) {
    updatePayload.country = parsed.data.country === '' ? null : parsed.data.country
  }

  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json({ error: 'No fields to update.' }, { status: 400 })
  }

  const { error } = await supabase.from('profiles').update(updatePayload).eq('id', user.id)

  if (error) {
    // Postgres unique constraint violation on handle
    if (error.code === '23505') {
      return NextResponse.json(
        { error: 'That handle is already taken.' },
        { status: 409, headers: rateLimitHeaders(limitResult) },
      )
    }
    console.error('[PATCH /api/profile]', error.message)
    return NextResponse.json(
      { error: 'Failed to update profile.' },
      { status: 500, headers: rateLimitHeaders(limitResult) },
    )
  }

  return NextResponse.json(
    { message: 'Profile updated.' },
    { status: 200, headers: rateLimitHeaders(limitResult) },
  )
}
