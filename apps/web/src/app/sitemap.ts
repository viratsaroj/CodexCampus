import type { MetadataRoute } from 'next'
import { createClient } from '@/lib/supabase/server'

/**
 * Next.js built-in sitemap generation.
 * Served at https://codexcampus.com/sitemap.xml
 *
 * Includes:
 * - Static marketing pages
 * - All public, non-deleted developer profiles (/@handle)
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = 'https://codexcampus.com'

  // Static pages
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: base,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 1.0,
    },
    {
      url: `${base}/verify`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${base}/pricing`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${base}/challenges`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${base}/legal/terms`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${base}/legal/privacy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ]

  // Dynamic public profile pages
  const supabase = await createClient()
  const { data: profiles } = await supabase
    .from('profiles')
    .select('handle, updated_at')
    .eq('is_public', true)
    .is('deleted_at', null)

  const profileRoutes: MetadataRoute.Sitemap = (profiles ?? []).map((p) => ({
    url: `${base}/@${p.handle}`,
    lastModified: new Date(p.updated_at),
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }))

  return [...staticRoutes, ...profileRoutes]
}
