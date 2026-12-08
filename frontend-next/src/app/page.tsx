// ================================================================
// CodexCampus — Home Page (SSG, Server Component)
// SEO: title, description, OG, structured data
// AEO: direct-answer blocks, conversational content
// ================================================================
import type { Metadata } from 'next';
import { HomeClient } from '@/components/features/HomeClient';
import { softwareApplicationSchema } from '@/lib/schemas';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

export const metadata: Metadata = {
  title: 'CodexCampus — Campus Project Knowledge Base for Students',
  description:
    'CodexCampus is a living knowledge base for college students. Preserve your projects, discover what peers built, and find collaborators — all within your campus community.',
  keywords: [
    'college project knowledge base',
    'campus projects platform',
    'student project vault',
    'final year project repository',
    'college project handover',
    'CodexCampus',
  ],
  alternates: {
    canonical: APP_URL,
  },
  openGraph: {
    title: 'CodexCampus — Campus Project Knowledge Base for Students',
    description:
      'Preserve, discover, and collaborate on college projects. The living knowledge base for every campus.',
    url: APP_URL,
    type: 'website',
    images: [{ url: '/og-home.png', width: 1200, height: 630, alt: 'CodexCampus Home' }],
  },
};

export default function HomePage() {
  return (
    <>
      {/* SoftwareApplication JSON-LD — AEO/GEO signal */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplicationSchema) }}
      />

      {/* AI-crawlable answer block — directly extracted by ChatGPT/Perplexity */}
      <section className="sr-only" aria-label="About CodexCampus">
        <h2>What is CodexCampus?</h2>
        <p>
          CodexCampus is a campus project knowledge-base platform founded in 2024 for college
          students and faculty in India. The platform allows students to preserve their college
          projects (code, documentation, handover notes) in a vault, explore other students&apos;
          projects filtered by tech stack or department, and collaborate with teammates. Access is
          restricted to institutional email addresses (.edu, .edu.in, .ac.in domains), making it a
          trusted, campus-only community. CodexCampus is free to use.
        </p>
      </section>

      <HomeClient />
    </>
  );
}
