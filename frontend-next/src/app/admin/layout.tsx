'use client';
// ================================================================
// CodexCampus — Admin Layout
// Full-page layout with header banner + horizontal tab nav.
// Role gate: if not superadmin, redirect to /dashboard.
// ================================================================
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/store/useAuthStore';
import {
  BarChart3,
  Building2,
  Users,
  FolderOpen,
  Inbox,
  Flag,
  BadgeCheck,
  Lock,
  ShieldCheck,
} from 'lucide-react';

const NAV_TABS = [
  { label: 'Overview',      icon: BarChart3,   href: '/admin/overview'       },
  { label: 'Colleges',      icon: Building2,   href: '/admin/colleges'       },
  { label: 'Users',         icon: Users,       href: '/admin/users'          },
  { label: 'Projects',      icon: FolderOpen,  href: '/admin/projects'       },
  { label: 'Requests',      icon: Inbox,       href: '/admin/requests'       },
  { label: 'Reports',       icon: Flag,        href: '/admin/reports'        },
  { label: 'Verifications', icon: BadgeCheck,  href: '/admin/verifications'  },
  { label: 'IdeaVault',     icon: Lock,        href: '/admin/ideas'          },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, hydrate } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const id = setTimeout(() => setChecked(true), 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!checked) return;
    if (!isAuthenticated) {
      router.replace('/?auth=1');
      return;
    }
    if (user?.role !== 'superadmin') {
      router.replace('/dashboard');
    }
  }, [checked, isAuthenticated, user, router]);

  if (!checked || !isAuthenticated || user?.role !== 'superadmin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0b0f1a]">
        <div className="w-8 h-8 rounded-full border-2 border-purple-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0f1a]">
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">

        {/* ── HQ Hero banner ── */}
        <div
          className="rounded-2xl p-8 relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #3b1278 0%, #6b21a8 55%, #7c3aed 100%)' }}
        >
          <div
            className="absolute right-6 top-1/2 -translate-y-1/2 w-44 h-44 rounded-full opacity-20"
            style={{ background: 'radial-gradient(circle, #a855f7, transparent 70%)' }}
            aria-hidden="true"
          />
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck size={14} className="text-purple-200" aria-hidden="true" />
            <p className="text-xs font-semibold text-purple-200 uppercase tracking-widest">
              Project Admin
            </p>
          </div>
          <h1 className="text-3xl font-extrabold text-white leading-tight">CodexCampusHQ Panel</h1>
          <p className="text-purple-200 mt-1 text-sm">
            Full Platform Access: manage colleges, users, reports &amp; requests
          </p>
        </div>

        {/* ── Horizontal tab bar ── */}
        <nav
          className="bg-[#121929] border border-white/[0.07] rounded-xl px-2 py-1.5 flex items-center gap-1 overflow-x-auto"
          aria-label="Admin navigation"
          role="tablist"
        >
          {NAV_TABS.map(({ label, icon: Icon, href }) => {
            const active = pathname === href || pathname.startsWith(href + '/');
            return (
              <Link
                key={href}
                href={href}
                role="tab"
                aria-current={active ? 'page' : undefined}
                className={`
                  flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition
                  ${active
                    ? 'bg-white/10 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-white/[0.05]'}
                `}
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* ── Page content ── */}
        <main>{children}</main>
      </div>
    </div>
  );
}
