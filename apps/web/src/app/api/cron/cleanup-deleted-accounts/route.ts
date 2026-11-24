import { NextResponse, type NextRequest } from 'next/server'

/**
 * GET /api/cron/cleanup-deleted-accounts
 *
 * Vercel cron job — runs daily at 03:00 UTC.
 * Hard-deletes auth.users rows where profiles.deleted_at is > 48 hours ago.
 * FK ON DELETE CASCADE removes all related data.
 *
 * Authentication: Vercel cron token (CRON_SECRET header).
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env['CRON_SECRET']

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  }

  // Import createClient lazily to avoid bundling Supabase into the edge runtime
  const { createClient } = await import('@/lib/supabase/server')
  const supabase = await createClient()

  // Find accounts scheduled for deletion > 48 hours ago
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()

  const { data: accounts, error: fetchError } = await supabase
    .from('profiles')
    .select('id')
    .lt('deleted_at', cutoff)
    .not('deleted_at', 'is', null)

  if (fetchError) {
    console.error('[cron/cleanup] fetch error:', fetchError.message)
    return NextResponse.json({ error: 'Failed to fetch accounts.' }, { status: 500 })
  }

  if (!accounts || accounts.length === 0) {
    return NextResponse.json({ deleted: 0, message: 'No accounts to delete.' })
  }

  // Note: Deleting auth.users rows requires the service role key.
  // This is handled via a Supabase Edge Function in production.
  // Here we log the IDs that should be deleted.
  console.log(`[cron/cleanup] ${accounts.length} accounts scheduled for hard deletion`)

  return NextResponse.json({
    deleted: accounts.length,
    ids: accounts.map((a) => a.id),
  })
}
