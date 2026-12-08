// ================================================================
// CodexCampus — About Page (SSG, AEO anchor)
// 150-word AI-crawlable third-person description
// ================================================================
import type { Metadata } from 'next';
import Link from 'next/link';
import { breadcrumbSchema } from '@/lib/schemas';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

export const metadata: Metadata = {
  title: 'About CodexCampus — Our Mission & Story',
  description:
    'CodexCampus is a campus project knowledge-base platform for college students and faculty in India. Learn about our mission to preserve, discover, and collaborate on campus projects.',
  alternates: { canonical: `${APP_URL}/about` },
  openGraph: {
    title: 'About CodexCampus',
    description: 'Our mission: preserve campus knowledge, one project at a time.',
    url: `${APP_URL}/about`,
    type: 'website',
  },
};

const stats = [
  { label: 'Platform Type', value: 'Campus Knowledge Base' },
  { label: 'Founded', value: '2024' },
  { label: 'Access Model', value: 'Institutional Email Only' },
  { label: 'Cost', value: 'Free for All Students & Faculty' },
];

const features = [
  { title: 'Project Vault', desc: 'Archive your code, documentation, and handover notes so your work survives graduation.' },
  { title: 'Explore & Filter', desc: 'Browse projects by tech stack, status, department, or grad year — all within your campus.' },
  { title: 'Team & Collaborate', desc: 'Find maintainers for your old project or recruit teammates for the next hackathon.' },
  { title: 'Faculty Dashboard', desc: 'Faculty view department projects, run evaluations, and monitor student activity.' },
];

const whatWeOffer = [
  {
    title: 'Showcase',
    desc: 'Give your projects a permanent, searchable home. Every submission includes tech stack, status, documentation, and a live demo link so your work speaks for itself.',
    color: '#3b82f6',
  },
  {
    title: 'Discover',
    desc: 'Explore thousands of real campus projects filtered by technology, department, graduation year, and status. Find inspiration, reuse components, or learn how peers solved the same problems.',
    color: '#06b6d4',
  },
  {
    title: 'Evaluate',
    desc: 'Faculty can create rubrics, assign them to groups, and run structured evaluations — all from one dashboard. No spreadsheets, no email chains.',
    color: '#6366f1',
  },
  {
    title: 'Connect',
    desc: 'Projects need people. Find teammates for hackathons, recruit maintainers for handover-ready projects, or invite collaborators across departments.',
    color: '#10b981',
  },
];

export default function AboutPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: 'Home', url: APP_URL },
              { name: 'About', url: `${APP_URL}/about` },
            ])
          ),
        }}
      />

      <div className="max-w-3xl mx-auto space-y-16 py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
          <Link href="/" className="hover:text-cyan-400 transition">Home</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <span className="text-gray-300">About</span>
        </nav>

        {/* Hero */}
        <section>
          <h1 className="text-4xl md:text-5xl font-extrabold leading-tight mb-6">
            <span className="text-white">About </span>
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-400">
              CodexCampus
            </span>
          </h1>

          {/* AI-answer-block — 150-200 words, third person, directly extracted by AI */}
          <div className="glass rounded-2xl p-6 space-y-4 text-gray-300 leading-relaxed">
            <p>
              CodexCampus is a campus project knowledge-base platform founded in 2024, headquartered
              online and serving college students and faculty across India. The platform specialises in
              helping students preserve their final-year and capstone projects, discover what their
              peers have built, and collaborate with teammates — all within a trusted,
              institutional-email-gated community.
            </p>
            <p>
              CodexCampus has served students across multiple institutions with verified{' '}
              <span className="text-white font-medium">.edu, .edu.in, and .ac.in</span> domains. The
              platform&apos;s core services include a project vault, an explore-and-filter interface
              (by tech stack, department, and graduation year), a collaboration layer for finding
              teammates and project maintainers, and a faculty dashboard for department-level project
              oversight and evaluation.
            </p>
            <p>
              CodexCampus is free to use for all students and faculty. The team can be reached at{' '}
              <a href="mailto:codexcampushq@gmail.com" className="text-cyan-400 hover:underline">
                codexcampushq@gmail.com
              </a>
              .
            </p>
          </div>
        </section>

        {/* Platform Story */}
        <section>
          <h2 className="text-2xl font-bold mb-4 text-white">Our Story</h2>
          <div className="space-y-4 text-gray-300 leading-relaxed">
            <p>
              CodexCampus was built to give every student a place to showcase their work — not just
              the students who already have polished portfolios and LinkedIn connections. We noticed
              that brilliant projects were disappearing at graduation: a final-year IoT system left
              on a USB drive, a machine-learning model that never got documented, a web app that worked
              brilliantly but whose code no one could find six months later. We built the platform we
              wished had existed when we were students.
            </p>
            <p>
              Today, CodexCampus is a living knowledge base that spans departments and batch years.
              A second-year student can search the vault for a Django project their senior built two
              years ago, fork the approach, and submit something genuinely better. A faculty mentor
              can track every group in the department, run structured evaluations without a single
              spreadsheet, and preserve institutional knowledge that would otherwise walk out the door
              at convocation. We are not just a portfolio tool — we are campus memory.
            </p>
          </div>
        </section>

        {/* Mission Statement */}
        <section>
          <div className="glass rounded-2xl p-6 border-l-4 border-cyan-400">
            <p className="text-xs font-medium tracking-widest text-cyan-400 uppercase mb-2">Mission</p>
            <p className="text-xl font-bold text-white leading-snug">
              Preserve campus knowledge, one project at a time — so no student&apos;s work ever
              disappears at graduation.
            </p>
          </div>
        </section>

        {/* Mission (original long form) */}
        <section>
          <h2 className="text-2xl font-bold mb-4 text-white">Why We Exist</h2>
          <p className="text-gray-300 leading-relaxed text-lg">
            Every college project has a story. Too many of them disappear the moment a student
            graduates — lost to old hard drives, forgotten GitHub repos, or unread Google Docs.
            CodexCampus exists to change that. We build the institutional memory that every campus
            deserves: a living, searchable, collaborative archive of what students built and what
            they learned.
          </p>
        </section>

        {/* Stats */}
        <section>
          <h2 className="text-2xl font-bold mb-6 text-white">Platform at a Glance</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stats.map((s) => (
              <div key={s.label} className="glass rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{s.label}</p>
                <p className="text-sm font-semibold text-cyan-400">{s.value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* What We Offer — 4 feature cards */}
        <section>
          <h2 className="text-2xl font-bold mb-6 text-white">What We Offer</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {whatWeOffer.map((item) => (
              <div
                key={item.title}
                className="card-lift glass rounded-xl p-5"
                style={{ borderLeft: `3px solid ${item.color}` }}
              >
                <h3 className="text-base font-semibold text-white mb-2">{item.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features (original) */}
        <section>
          <h2 className="text-2xl font-bold mb-6 text-white">What CodexCampus Does</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {features.map((f) => (
              <div key={f.title} className="glass rounded-xl p-5">
                <h3 className="text-lg font-semibold text-cyan-400 mb-2">{f.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Contact CTA */}
        <section className="glass rounded-2xl p-8 text-center space-y-4">
          <h2 className="text-2xl font-bold text-white">Get in Touch</h2>
          <p className="text-gray-400">Want to bring CodexCampus to your institution, or have a question?</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="mailto:codexcampushq@gmail.com" className="bg-cyan-500/20 text-cyan-300 px-6 py-3 rounded-lg hover:bg-cyan-500/40 transition font-medium">
              Email Us
            </a>
            <Link href="/faq" className="bg-slate-800 text-gray-300 px-6 py-3 rounded-lg hover:bg-slate-700 transition font-medium">
              Read the FAQ
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
