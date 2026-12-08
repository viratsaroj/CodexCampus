// ================================================================
// CodexCampus — Programmatic SEO: /explore/[tech]
// One SSG page per tech stack — targets "[tech] college projects"
// ================================================================
import type { Metadata } from 'next';
import Link from 'next/link';
import { breadcrumbSchema } from '@/lib/schemas';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

const TECH_META: Record<string, { displayName: string; description: string }> = {
  react: { displayName: 'React', description: 'Browse college projects built with React — from final year projects to hackathon prototypes built by students across India.' },
  python: { displayName: 'Python', description: 'Discover Python college projects including machine learning, data science, Django web apps, and automation tools built by students.' },
  nodejs: { displayName: 'Node.js', description: 'Find Node.js and Express college projects — REST APIs, real-time apps, and backend systems built by students.' },
  mongodb: { displayName: 'MongoDB', description: 'Browse college projects using MongoDB — full-stack MERN apps, data management systems, and more.' },
  postgresql: { displayName: 'PostgreSQL', description: 'Discover PostgreSQL college projects — relational database systems, analytics platforms, and enterprise apps built by students.' },
  django: { displayName: 'Django', description: 'Find Django college projects — web platforms, admin systems, and Python-powered applications built by students.' },
  flutter: { displayName: 'Flutter', description: 'Browse Flutter college projects — cross-platform mobile apps for Android and iOS built by students.' },
  java: { displayName: 'Java', description: 'Discover Java college projects — desktop applications, Android apps, backend systems, and enterprise software.' },
  cpp: { displayName: 'C++', description: 'Find C++ college projects — systems programming, algorithms, game development, and embedded systems work.' },
  nextjs: { displayName: 'Next.js', description: 'Browse Next.js college projects — full-stack React applications with SSR, SEO-optimized platforms, and modern web apps.' },
};

const ALL_TECHS = Object.keys(TECH_META);

interface Props {
  params: Promise<{ tech: string }>;
}

export async function generateStaticParams() {
  return ALL_TECHS.map((tech) => ({ tech }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tech } = await params;
  const meta = TECH_META[tech];
  if (!meta) return {};

  return {
    title: `${meta.displayName} College Projects — CodexCampus`,
    description: meta.description,
    alternates: { canonical: `${APP_URL}/explore/${tech}` },
    openGraph: {
      title: `${meta.displayName} College Projects — CodexCampus`,
      description: meta.description,
      url: `${APP_URL}/explore/${tech}`,
    },
  };
}

export default async function TechExplorePage({ params }: Props) {
  const { tech } = await params;
  const meta = TECH_META[tech];
  if (!meta) return <div className="text-center py-16 text-gray-400">Tech stack not found.</div>;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: 'Home', url: APP_URL },
              { name: 'Explore', url: `${APP_URL}/explore` },
              { name: `${meta.displayName} Projects`, url: `${APP_URL}/explore/${tech}` },
            ])
          ),
        }}
      />

      <div className="max-w-3xl mx-auto space-y-10 py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
          <Link href="/" className="hover:text-cyan-400 transition">Home</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <Link href="/explore" className="hover:text-cyan-400 transition">Explore</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <span className="text-gray-300">{meta.displayName}</span>
        </nav>

        {/* Header */}
        <div className="glass rounded-2xl p-8">
          <h1 className="text-4xl font-extrabold mb-4 text-white">
            {meta.displayName} College Projects
          </h1>
          <p className="text-gray-300 text-lg leading-relaxed mb-6">{meta.description}</p>
          <p className="text-gray-400 text-sm mb-6">
            Browse, search, and filter {meta.displayName} projects from students across India —
            final year projects, hackathon prototypes, and open-source campus tools, all archived
            with handover notes.
          </p>

          {/* AI-answer-block for direct extraction */}
          <div className="bg-slate-800/60 rounded-xl p-5 space-y-2">
            <h2 className="text-lg font-semibold text-cyan-400">
              What {meta.displayName} college projects are available on CodexCampus?
            </h2>
            <p className="text-gray-300 text-sm leading-relaxed">
              CodexCampus hosts {meta.displayName} college projects submitted by students from
              verified Indian institutions. Projects are tagged with their tech stack, project
              status (Handover Ready, Need Maintainers, or Active FYP), and include documentation
              on what works, known bugs, and how to continue the project. Login with your
              institutional email to browse all {meta.displayName} projects.
            </p>
          </div>
        </div>

        {/* CTA */}
        <div className="flex flex-col sm:flex-row gap-4">
          <Link
            href="/explore"
            className="flex-1 text-center bg-gradient-to-r from-cyan-500 to-blue-500 text-white px-6 py-4 rounded-xl font-semibold hover:opacity-90 transition"
          >
            Browse All {meta.displayName} Projects
          </Link>
          <Link
            href="/add-to-vault"
            className="flex-1 text-center glass text-gray-300 px-6 py-4 rounded-xl font-semibold hover:border-cyan-500/40 transition"
          >
            Add Your {meta.displayName} Project
          </Link>
        </div>

        {/* Related tech stacks */}
        <div>
          <h2 className="text-xl font-bold text-white mb-4">Browse Other Tech Stacks</h2>
          <div className="flex flex-wrap gap-2">
            {ALL_TECHS
              .filter((t) => t !== tech)
              .map((t) => (
                <Link
                  key={t}
                  href={`/explore/${t}`}
                  className="glass px-4 py-2 rounded-lg text-sm text-gray-300 hover:text-cyan-400 hover:border-cyan-500/40 transition"
                >
                  {TECH_META[t]?.displayName ?? t}
                </Link>
              ))}
          </div>
        </div>
      </div>
    </>
  );
}
