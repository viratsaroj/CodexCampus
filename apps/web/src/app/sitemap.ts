import type { MetadataRoute } from 'next'
import { createClient } from '@/lib/supabase/server'

const BASE_URL = 'https://codexcampus.com'
/** Max profiles to include per sitemap page (Google limit: 50 000 URLs / 50 MB) */
const PAGE_SIZE = 5_000

/**
 * Next.js sitemap index — served at https://codexcampus.com/sitemap.xml
 *
 * Uses generateSitemaps() to paginate profiles so the sitemap never
 * exceeds Google's 50,000-URL limit per file, regardless of user growth.
 *
 * Individual sitemap files:
 *   /sitemap/0.xml  — static marketing pages
 *   /sitemap/1.xml  — first PAGE_SIZE public profiles
 *   /sitemap/2.xml  — next PAGE_SIZE public profiles, etc.
 */
export async function generateSitemaps() {
  const supabase = await createClient()
  const { count } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('is_public', true)
    .is('deleted_at', null)

  const profilePages = Math.ceil((count ?? 0) / PAGE_SIZE)
  // Page 0 = static routes; pages 1..N = profile batches
  return Array.from({ length: profilePages + 1 }, (_, i) => ({ id: i }))
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  // Page 0: static marketing pages
  if (id === 0) {
    return [
      { url: BASE_URL, lastModified: new Date(), changeFrequency: 'monthly', priority: 1.0 },
      {
        url: `${BASE_URL}/verify`,
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.8,
      },
      {
        url: `${BASE_URL}/pricing`,
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.7,
      },
      {
        url: `${BASE_URL}/challenges`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.7,
      },
      {
        url: `${BASE_URL}/legal/terms`,
        lastModified: new Date(),
        changeFrequency: 'yearly',
        priority: 0.3,
      },
      {
        url: `${BASE_URL}/legal/privacy`,
        lastModified: new Date(),
        changeFrequency: 'yearly',
        priority: 0.3,
      },
    ]
  }

  // Pages 1+: paginated public profiles
  const offset = (id - 1) * PAGE_SIZE
  const supabase = await createClient()
  const { data: profiles } = await supabase
    .from('profiles')
    .select('handle, updated_at')
    .eq('is_public', true)
    .is('deleted_at', null)
    .range(offset, offset + PAGE_SIZE - 1)
    .order('updated_at', { ascending: false })

  return (profiles ?? []).map((p) => ({
    url: `${BASE_URL}/@${p.handle}`,
    lastModified: new Date(p.updated_at),
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }))
}
