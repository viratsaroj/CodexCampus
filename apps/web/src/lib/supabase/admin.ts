import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

/**
 * Supabase Admin client — uses the SERVICE ROLE KEY.
 *
 * IMPORTANT: Only import this in server-side code (Route Handlers, Server Actions).
 * Never expose the service role key to the browser.
 *
 * Used for:
 * - auth.admin.generateLink() to create magic-link tokens we send ourselves via Resend
 * - Any admin-level DB operations that bypass Row Level Security
 */
export function createAdminClient() {
  const url = process.env['NEXT_PUBLIC_SUPABASE_URL']
  const serviceKey = process.env['SUPABASE_SERVICE_ROLE_KEY']

  if (!url || !serviceKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables',
    )
  }

  return createClient<Database>(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
