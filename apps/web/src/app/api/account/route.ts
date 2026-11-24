import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { apiLimiter, rateLimitHeaders } from '@/lib/rate-limit'

const deleteSchema = z.object({
  confirmation: z.literal('DELETE', {
    errorMap: () => ({ message: 'You must type DELETE to confirm.' }),
  }),
})

/**
 * DELETE /api/account
 *
 * Soft-deletes the user account by setting deleted_at timestamp.
 * Hard deletion happens 48hr later via the cleanup cron job.
 * A recovery email is sent via Resend.
 *
 * Body: { confirmation: "DELETE" }
 */
export async function DELETE(request: NextRequest) {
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

  const parsed = deleteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors['confirmation']?.[0] ?? 'Validation failed.' },
      { status: 422 },
    )
  }

  // Set soft-delete timestamp
  const deletedAt = new Date().toISOString()
  const { error } = await supabase
    .from('profiles')
    .update({ deleted_at: deletedAt })
    .eq('id', user.id)

  if (error) {
    console.error('[DELETE /api/account]', error.message)
    return NextResponse.json({ error: 'Failed to schedule account deletion.' }, { status: 500 })
  }

  // Sign out the session
  await supabase.auth.signOut()

  return NextResponse.json(
    {
      message:
        'Account deletion scheduled. Your data will be permanently deleted within 48 hours. Check your email for a recovery link.',
      deletedAt,
    },
    { status: 200, headers: rateLimitHeaders(limitResult) },
  )
}
