import { NextResponse, type NextRequest } from 'next/server'
import { createClient as createServerClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

/**
 * GET /api/cron/cleanup-deleted-accounts
 *
 * Vercel cron job — runs daily at 03:00 UTC.
 * Hard-deletes auth.users rows where profiles.deleted_at is > 48 hours ago.
 * FK ON DELETE CASCADE removes all related data automatically.
 *
 * Authentication: Vercel cron token (Authorization: Bearer <CRON_SECRET>).
 * Requires SUPABASE_SERVICE_ROLE_KEY — the service role bypasses RLS and can
 * delete rows from auth.users via the Supabase Admin API.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env['CRON_SECRET']

  // Fail closed: if CRON_SECRET is not set, reject all requests
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  }

  const supabaseUrl = process.env['NEXT_PUBLIC_SUPABASE_URL']
  const serviceRoleKey = process.env['SUPABASE_SERVICE_ROLE_KEY']

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('[cron/cleanup] Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
    return NextResponse.json({ error: 'Server misconfiguration.' }, { status: 500 })
  }

  // Service-role client — bypasses RLS, can delete auth.users
  const supabase = createServerClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  })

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

  // Hard-delete each user via the Admin API — cascade removes all related rows
  const results = await Promise.allSettled(
    accounts.map((account) => supabase.auth.admin.deleteUser(account.id)),
  )

  const succeeded = results.filter((r) => r.status === 'fulfilled').length
  const failed = results.filter((r) => r.status === 'rejected').length

  if (failed > 0) {
    console.error(`[cron/cleanup] ${failed}/${accounts.length} deletions failed`)
  }

  console.log(`[cron/cleanup] deleted ${succeeded}/${accounts.length} accounts`)

  return NextResponse.json({ deleted: succeeded, failed, total: accounts.length })
}
