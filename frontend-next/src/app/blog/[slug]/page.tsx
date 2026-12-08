// ================================================================
// CodexCampus — Blog Post Page (SSG with generateStaticParams)
// BlogPosting JSON-LD schema on every post
// ================================================================
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { MDXRemote } from 'next-mdx-remote/rsc';
import { getAllPosts, getPostBySlug } from '@/lib/blog';
import { blogPostingSchema, breadcrumbSchema } from '@/lib/schemas';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const posts = getAllPosts();
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return {};

  return {
    title: post.title,
    description: post.description,
    keywords: post.keywords,
    authors: [{ name: post.author }],
    alternates: { canonical: `${APP_URL}/blog/${slug}` },
    openGraph: {
      title: post.title,
      description: post.description,
      type: 'article',
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.author],
      images: post.image
        ? [{ url: post.image, alt: post.imageAlt ?? post.title }]
        : [{ url: '/og-default.png', alt: post.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const schema = blogPostingSchema({
    title: post.title,
    description: post.description,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
    author: post.author,
    image: post.image,
    slug,
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: 'Home', url: APP_URL },
              { name: 'Blog', url: `${APP_URL}/blog` },
              { name: post.title, url: `${APP_URL}/blog/${slug}` },
            ])
          ),
        }}
      />

      <article className="max-w-2xl mx-auto py-8 space-y-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
          <Link href="/" className="hover:text-cyan-400 transition">Home</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <Link href="/blog" className="hover:text-cyan-400 transition">Blog</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <span className="text-gray-300 truncate">{post.title}</span>
        </nav>

        {/* Header */}
        <header className="space-y-4">
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span className="bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded">{post.category}</span>
            <time dateTime={post.publishedAt}>
              {new Date(post.publishedAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}
            </time>
            <span>·</span>
            <span>{post.readingTime} min read</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white leading-tight">{post.title}</h1>
          <p className="text-gray-400 text-lg leading-relaxed">{post.description}</p>
          <p className="text-sm text-gray-500">By <span className="text-gray-300">{post.author}</span></p>
        </header>

        {/* MDX content */}
        <div className="prose prose-invert prose-cyan max-w-none
          prose-headings:text-white prose-p:text-gray-300 prose-li:text-gray-300
          prose-a:text-cyan-400 prose-a:no-underline hover:prose-a:underline
          prose-strong:text-white prose-code:text-cyan-300 prose-code:bg-slate-800
          prose-pre:bg-slate-900 prose-pre:border prose-pre:border-slate-700">
          <MDXRemote source={post.content} />
        </div>

        {/* Back link */}
        <div className="pt-8 border-t border-slate-800">
          <Link href="/blog" className="text-cyan-400 hover:underline text-sm font-medium">← Back to Blog</Link>
        </div>
      </article>
    </>
  );
}
