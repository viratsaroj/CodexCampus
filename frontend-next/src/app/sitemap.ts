// ================================================================
// CodexCampus — XML Sitemap (auto-generated)
// ================================================================
import type { MetadataRoute } from 'next';
import { getAllPosts } from '@/lib/blog';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

const TECH_STACKS = [
  'react', 'python', 'nodejs', 'mongodb', 'postgresql',
  'django', 'flutter', 'java', 'cpp', 'nextjs',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: APP_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1.0 },
    { url: `${APP_URL}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
    { url: `${APP_URL}/faq`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
    { url: `${APP_URL}/blog`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 },
  ];

  const techRoutes: MetadataRoute.Sitemap = TECH_STACKS.map((tech) => ({
    url: `${APP_URL}/explore/${tech}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  const blogRoutes: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${APP_URL}/blog/${post.slug}`,
    lastModified: new Date(post.updatedAt ?? post.publishedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...techRoutes, ...blogRoutes];
}
