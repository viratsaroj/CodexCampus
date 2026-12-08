'use client';
// ================================================================
// CodexCampus — AdminSidebar
// Stealth panel — no link back to the public website.
// ================================================================
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Users,
  FolderOpen,
  Inbox,
  BadgeCheck,
  Flag,
  Download,
  ShieldCheck,
} from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Overview',       icon: LayoutDashboard, href: '/admin/overview'       },
  { label: 'Colleges',       icon: Building2,       href: '/admin/colleges'       },
  { label: 'Users',          icon: Users,           href: '/admin/users'          },
  { label: 'Projects',       icon: FolderOpen,      href: '/admin/projects'       },
  { label: 'Requests',       icon: Inbox,           href: '/admin/requests'       },
  { label: 'Verifications',  icon: BadgeCheck,      href: '/admin/verifications'  },
  { label: 'Reports',        icon: Flag,            href: '/admin/reports'        },
  { label: 'Export',         icon: Download,        href: '/admin/export'         },
];

interface Props {
  onNavClick?: () => void;
}

export function AdminSidebar({ onNavClick }: Props) {
  const pathname = usePathname();

  return (
    <nav className="h-full flex flex-col bg-[#0d1220] border-r border-white/[0.07] w-56">
      {/* Logo / title */}
      <div className="flex items-center gap-2.5 px-4 py-5 border-b border-white/[0.07]">
        <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
          <ShieldCheck size={15} className="text-white" aria-hidden="true" />
        </div>
        <div>
          <span className="text-xs font-bold text-white leading-tight block">CodexCampus</span>
          <span className="text-[10px] text-blue-400 uppercase tracking-widest block">Admin</span>
        </div>
      </div>

      {/* Nav items */}
      <ul className="flex-1 py-3 space-y-0.5 px-2" role="list">
        {NAV_ITEMS.map(({ label, icon: Icon, href }) => {
          const active = pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavClick}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition
                  ${active
                    ? 'bg-blue-600/20 text-blue-300 border border-blue-600/30'
                    : 'text-gray-400 hover:text-white hover:bg-white/[0.05] border border-transparent'}
                `}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Footer hint (no public link — stealth) */}
      <div className="px-4 py-3 border-t border-white/[0.07]">
        <p className="text-[10px] text-gray-600 leading-relaxed">
          Super Admin only.<br />Direct URL access.
        </p>
      </div>
    </nav>
  );
}
