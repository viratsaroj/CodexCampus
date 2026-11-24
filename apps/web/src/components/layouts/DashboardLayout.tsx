'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  FolderGit2,
  BookOpen,
  GitMerge,
  Settings,
  HelpCircle,
  Menu,
  X,
  LogOut,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { signOut } from '@/lib/auth/actions'

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  exact?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, exact: true },
  { label: 'My Projects', href: '/dashboard/projects', icon: FolderGit2 },
  { label: 'Comprehension Logs', href: '/dashboard/logs', icon: BookOpen },
  { label: 'Import from GitHub', href: '/dashboard/import', icon: GitMerge },
  { label: 'Settings', href: '/settings', icon: Settings },
  { label: 'Help', href: '/help', icon: HelpCircle },
]

interface DashboardLayoutProps {
  children: React.ReactNode
  userHandle: string
  userName: string
  userAvatar: string | null
}

function NavLink({ item, onClick }: { item: NavItem; onClick?: () => void }) {
  const pathname = usePathname()
  const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href)
  const Icon = item.icon

  return (
    <li>
      <Link
        href={item.href}
        onClick={onClick}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          isActive
            ? 'bg-brand-50 text-brand-700'
            : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
        )}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {item.label}
      </Link>
    </li>
  )
}

function SidebarContent({
  userHandle,
  userName,
  userAvatar,
  onNavClick,
}: Omit<DashboardLayoutProps, 'children'> & { onNavClick?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="border-border-default border-b px-4 py-4">
        <Link
          href="/dashboard"
          className="text-text-primary flex items-center gap-2 text-base font-bold"
          aria-label="CodexCampus — go to dashboard"
        >
          CodexCampus
        </Link>
      </div>

      {/* Navigation */}
      <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <ul role="list" className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.href} item={item} onClick={onNavClick} />
          ))}
        </ul>
      </nav>

      {/* User info + sign out */}
      <div className="border-border-default border-t p-3">
        <div className="mb-2 flex items-center gap-3 rounded-lg px-2 py-2">
          {userAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={userAvatar}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <div
              className="bg-brand-100 text-brand-700 flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold"
              aria-hidden="true"
            >
              {userName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-text-primary truncate text-sm font-medium">{userName}</p>
            <p className="text-text-muted truncate text-xs">@{userHandle}</p>
          </div>
          <Link
            href={`/@${userHandle}`}
            aria-label="View public profile"
            className="text-text-muted hover:text-text-primary shrink-0"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <form action={signOut}>
          <button
            type="submit"
            className="text-text-secondary hover:bg-surface-muted hover:text-text-primary flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  )
}

export function DashboardLayout({
  children,
  userHandle,
  userName,
  userAvatar,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Close mobile sidebar on route change.
  // setState inside this effect is intentional — we sync local UI state
  // with an external event (Next.js navigation) which is exactly the
  // recommended use-case for effects.
  const pathname = usePathname()
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSidebarOpen(false)
  }, [pathname])

  // Trap focus in mobile drawer when open
  useEffect(() => {
    if (!sidebarOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [sidebarOpen])

  return (
    <div className="bg-surface-base flex h-screen overflow-hidden">
      {/* ---- Desktop sidebar (persistent) ---- */}
      <aside
        className="border-border-default bg-surface-base hidden w-60 shrink-0 border-r md:flex md:flex-col"
        aria-label="Sidebar"
      >
        <SidebarContent userHandle={userHandle} userName={userName} userAvatar={userAvatar} />
      </aside>

      {/* ---- Mobile drawer overlay ---- */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ---- Mobile sidebar drawer ---- */}
      <aside
        id="mobile-sidebar"
        className={cn(
          'border-border-default bg-surface-base fixed inset-y-0 left-0 z-50 w-72 border-r transition-transform duration-200 ease-in-out md:hidden',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Navigation"
        aria-hidden={!sidebarOpen}
      >
        <div className="border-border-default flex items-center justify-between border-b px-4 py-4">
          <span className="text-text-primary text-base font-bold">CodexCampus</span>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="text-text-secondary hover:bg-surface-muted rounded-md p-1"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <SidebarContent
          userHandle={userHandle}
          userName={userName}
          userAvatar={userAvatar}
          onNavClick={() => setSidebarOpen(false)}
        />
      </aside>

      {/* ---- Main content area ---- */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Mobile topbar */}
        <header className="border-border-default flex items-center gap-3 border-b px-4 py-3 md:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-expanded={sidebarOpen}
            aria-controls="mobile-sidebar"
            aria-label="Open navigation menu"
            className="text-text-secondary hover:bg-surface-muted rounded-md p-1"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="text-text-primary text-base font-semibold">CodexCampus</span>
        </header>

        {/* Page content */}
        <main id="main-content" className="flex-1 overflow-y-auto" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  )
}
