'use client';
// ================================================================
// CodexCampus — Home Page Client Component
// Handles auth-aware card click logic
// ================================================================
import { Search, Lock, Users, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';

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
    meta: 'Browse 100+ campus projects',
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

export function HomeClient() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuthStore();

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
    <div className="hero-grid min-h-[calc(100vh-80px)] flex flex-col items-center justify-center text-center px-4 py-20">
      {/* Eyebrow */}
      <p className="text-xs font-medium tracking-widest text-blue-400 uppercase mb-5 opacity-80">
        Campus · Code · Community
      </p>

      {/* Headline */}
      <h1 className="text-4xl sm:text-6xl font-bold leading-tight text-white max-w-3xl mb-5">
        Build it today.{' '}
        <span className="text-gray-400 font-normal">Leave it for tomorrow.</span>
      </h1>

      {/* Subheadline */}
      <p className="text-base sm:text-lg text-gray-400 max-w-xl leading-relaxed mb-16">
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
              className="group relative rounded-xl p-6 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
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
  );
}
