// ================================================================
// CodexCampus — Blog Index (SSG)
// ================================================================
import type { Metadata } from 'next';
import Link from 'next/link';
import { getAllPosts } from '@/lib/blog';
import { breadcrumbSchema } from '@/lib/schemas';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

export const metadata: Metadata = {
  title: 'Blog — CodexCampus',
  description:
    'Guides, tips, and insights on college project documentation, final year projects, campus collaboration, and software engineering for students.',
  alternates: { canonical: `${APP_URL}/blog` },
  openGraph: {
    title: 'Blog — CodexCampus',
    description: 'Guides on college projects, FYP documentation, and campus collaboration.',
    url: `${APP_URL}/blog`,
    type: 'website',
  },
};

export default function BlogIndexPage() {
  const posts = getAllPosts();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: 'Home', url: APP_URL },
              { name: 'Blog', url: `${APP_URL}/blog` },
            ])
          ),
        }}
      />

      <div className="max-w-3xl mx-auto space-y-10 py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
          <Link href="/" className="hover:text-cyan-400 transition">Home</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <span className="text-gray-300">Blog</span>
        </nav>

        <div>
          <h1 className="text-4xl font-extrabold mb-3 text-white">Blog</h1>
          <p className="text-gray-400 text-lg">
            Guides and insights on college projects, documentation, and campus collaboration.
          </p>
        </div>

        {posts.length === 0 ? (
          <div className="glass rounded-2xl p-12 text-center">
            <p className="text-gray-400 text-lg">Coming soon — our first articles are on the way.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {posts.map((post) => (
              <article key={post.slug} className="glass rounded-xl p-6 hover:border-cyan-500/40 transition group">
                <Link href={`/blog/${post.slug}`} className="block space-y-3">
                  <div className="flex items-center gap-3 text-xs text-gray-500">
                    <span>{post.category}</span>
                    <span>·</span>
                    <time dateTime={post.publishedAt}>
                      {new Date(post.publishedAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </time>
                    <span>·</span>
                    <span>{post.readingTime} min read</span>
                  </div>
                  <h2 className="text-xl font-bold text-white group-hover:text-cyan-400 transition">{post.title}</h2>
                  <p className="text-gray-400 text-sm leading-relaxed">{post.description}</p>
                  <span className="text-cyan-400 text-sm font-medium group-hover:underline">Read more →</span>
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
