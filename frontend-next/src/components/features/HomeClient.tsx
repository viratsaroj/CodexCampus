'use client';
// ================================================================
// CodexCampus — Home Page Client Component
// Handles auth-aware card click logic + UI polish (ST-10)
// ================================================================
import { Search, Lock, Users, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/useAuthStore';
import { api } from '@/lib/api';

interface Card {
  title: string;
  accent: string;
  accentText: string;
  to: string;
  icon: LucideIcon;
  desc: string;
  meta: string;
}

const cards: Card[] = [
  {
    title: 'Discover',
    accent: '#3b82f6',      /* blue */
    accentText: '#93c5fd',
    to: '/explore',
    icon: Search,
    desc: 'Search the campus vault for inspiration. Filter projects by tech stack, reuse shared code, and learn exactly how your peers built their prototypes.',
    meta: 'Browse campus projects',
  },
  {
    title: 'Preserve',
    accent: '#6366f1',      /* indigo */
    accentText: '#a5b4fc',
    to: '/add-to-vault',
    icon: Lock,
    desc: "Archive your late-night hacks and major projects so your work doesn't disappear. Claim a permanent spot in your campus knowledge base.",
    meta: 'Your code, your legacy',
  },
  {
    title: 'Collaborate',
    accent: '#10b981',      /* emerald */
    accentText: '#6ee7b7',
    to: '/explore',
    icon: Users,
    desc: 'Find developers with the exact skills you need, recruit maintainers for old projects, or build your team for the next hackathon.',
    meta: 'Campus-only community',
  },
];

const techBadges = [
  'React', 'Node.js', 'Python', 'MongoDB', 'MySQL', 'Flask', 'Django',
  'TensorFlow', 'Next.js', 'TypeScript', 'Express', 'PostgreSQL', 'Firebase',
  'Vue.js', 'FastAPI', 'Tailwind CSS', 'Redux', 'GraphQL', 'Docker', 'Keras',
  /* duplicate for seamless loop */
  'React', 'Node.js', 'Python', 'MongoDB', 'MySQL', 'Flask', 'Django',
  'TensorFlow', 'Next.js', 'TypeScript', 'Express', 'PostgreSQL', 'Firebase',
  'Vue.js', 'FastAPI', 'Tailwind CSS', 'Redux', 'GraphQL', 'Docker', 'Keras',
];

const testimonials = [
  {
    quote: "I uploaded my final-year ML project and three juniors from my own college picked it up the next semester. That's exactly what I hoped for.",
    name: 'Aryan Mehta',
    college: 'VIT Vellore · CSE, 2024',
    initial: 'A',
    color: '#3b82f6',
  },
  {
    quote: "CodexCampus made it so easy to find a team for the hackathon. I found two teammates with the exact React + Firebase stack I needed in under 10 minutes.",
    name: 'Priya Nair',
    college: 'BITS Pilani · ECE, 2025',
    initial: 'P',
    color: '#6366f1',
  },
  {
    quote: "As a faculty mentor, the department dashboard saved me hours every week. I can track all group submissions and run evaluations from one screen.",
    name: 'Dr. Suresh Iyer',
    college: 'NSIT Delhi · Faculty, Dept. of IT',
    initial: 'S',
    color: '#10b981',
  },
];

/* Animated headline phrases — cycled via CSS @keyframes wordFade */
const phrases = [
  'Showcase Your Code',
  'Build Your Portfolio',
  'Impress Recruiters',
  'Share Your Projects',
];

interface StatsResponse {
  projects: number;
  students: number;
  colleges: number;
}

export function HomeClient() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuthStore();

  const { data: stats } = useQuery<StatsResponse>({
    queryKey: ['platform-stats'],
    queryFn: () => api.get<StatsResponse>('/api/stats'),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const handleCardClick = (cardTitle: string, to: string) => {
    if (!isAuthenticated) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
      return;
    }
    if (user?.role === 'faculty' && cardTitle === 'Preserve') {
      router.push('/dashboard?tab=department');
      return;
    }
    router.push(to);
  };

  return (
    <div className="flex flex-col items-center w-full">
      {/* ── Hero ─────────────────────────────────────────── */}
      <div className="hero-grid w-full flex flex-col items-center justify-center text-center px-4 py-20 pb-16">
        {/* Eyebrow */}
        <p className="text-xs font-medium tracking-widest text-blue-400 uppercase mb-5 opacity-80">
          Campus · Code · Community
        </p>

        {/* Static headline with animated word swap */}
        <h1 className="text-4xl sm:text-6xl font-bold leading-tight text-white max-w-3xl mb-3">
          Build it today.{' '}
          <span className="text-gray-400 font-normal">Leave it for tomorrow.</span>
        </h1>

        {/* Animated sub-phrase */}
        <div
          className="relative h-10 overflow-hidden mb-5"
          aria-label="Animated phrases"
          aria-live="off"
        >
          {phrases.map((phrase, i) => (
            <span
              key={phrase}
              className="word-fade absolute inset-0 flex items-center justify-center text-lg sm:text-xl font-semibold text-blue-400"
              style={{ animationDelay: `${i * 3}s`, animationDuration: `${phrases.length * 3}s` }}
              aria-hidden={i !== 0}
            >
              {phrase}
            </span>
          ))}
        </div>

        {/* Subheadline */}
        <p className="text-base sm:text-lg text-gray-400 max-w-xl leading-relaxed mb-14">
          A living knowledge base for college students. Share what you built, discover what peers
          created, and carry forward the ideas that matter most on your campus.
        </p>

        {/* Feature cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-3xl">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                onClick={() => handleCardClick(card.title, card.to)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleCardClick(card.title, card.to)}
                aria-label={`${card.title} — ${card.desc}`}
                className="card-lift group relative rounded-xl p-6 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLDivElement).style.borderColor = card.accent + '55';
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border)';
                }}
              >
                {/* Left accent stripe */}
                <div
                  className="absolute left-0 top-6 bottom-6 w-0.5 rounded-full"
                  style={{ background: card.accent }}
                  aria-hidden="true"
                />

                {/* Icon */}
                <div
                  className="mb-4 inline-flex items-center justify-center w-9 h-9 rounded-lg"
                  style={{ background: card.accent + '1a' }}
                  aria-hidden="true"
                >
                  <Icon size={16} style={{ color: card.accentText }} strokeWidth={2} />
                </div>

                {/* Title */}
                <h3 className="text-sm font-semibold text-white mb-2">{card.title}</h3>

                {/* Description */}
                <p className="text-xs text-gray-400 leading-relaxed mb-4">{card.desc}</p>

                {/* Meta line */}
                <p className="text-xs font-medium" style={{ color: card.accentText }}>
                  {card.meta} →
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Live Stats Bar ───────────────────────────────── */}
      <section
        className="w-full max-w-3xl px-4 pb-16"
        aria-label="Platform statistics"
      >
        <div
          className="grid grid-cols-3 gap-4 rounded-2xl p-6"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          {[
            { label: 'Projects Uploaded', value: stats?.projects ?? '—', color: '#3b82f6' },
            { label: 'Students', value: stats?.students ?? '—', color: '#6366f1' },
            { label: 'Colleges', value: stats?.colleges ?? '—', color: '#10b981' },
          ].map((kpi) => (
            <div key={kpi.label} className="text-center">
              <p
                className="count-up text-3xl sm:text-4xl font-extrabold tabular-nums"
                style={{ color: kpi.color }}
              >
                {typeof kpi.value === 'number'
                  ? kpi.value.toLocaleString('en-IN')
                  : kpi.value}
              </p>
              <p className="text-xs text-gray-500 mt-1 leading-tight">{kpi.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Tech Showcase Scrolling Row ──────────────────── */}
      <section className="w-full overflow-hidden pb-16" aria-label="Supported technologies">
        <p className="text-center text-xs font-medium tracking-widest text-gray-600 uppercase mb-5">
          Built with every stack
        </p>
        <div className="marquee-track flex gap-3 w-max">
          {techBadges.map((tech, i) => (
            <span
              key={`${tech}-${i}`}
              className="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                color: '#9ca3af',
              }}
            >
              {tech}
            </span>
          ))}
        </div>
      </section>

      {/* ── Testimonials ─────────────────────────────────── */}
      <section className="w-full max-w-5xl px-4 pb-20" aria-label="Student testimonials">
        <p className="text-center text-xs font-medium tracking-widest text-gray-600 uppercase mb-8">
          What students say
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {testimonials.map((t) => (
            <figure
              key={t.name}
              className="card-lift rounded-xl p-5 flex flex-col gap-4"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <blockquote>
                <p className="text-sm text-gray-300 leading-relaxed">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </blockquote>
              <figcaption className="flex items-center gap-3 mt-auto">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                  style={{ background: t.color }}
                  aria-hidden="true"
                >
                  {t.initial}
                </div>
                <div>
                  <p className="text-xs font-semibold text-white leading-tight">{t.name}</p>
                  <p className="text-xs text-gray-500 leading-tight">{t.college}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
