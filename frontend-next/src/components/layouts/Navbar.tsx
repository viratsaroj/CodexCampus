'use client';
// ================================================================
// CodexCampus — Navbar (Client Component)
// Auth-aware, mobile menu, login modal trigger
// ================================================================
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  Menu, X, BookOpen, LogOut, FolderOpen, Bookmark,
  User, BarChart3, Rss,
} from 'lucide-react';
import { LoginModal } from '@/components/features/LoginModal';
import { ContactModal } from '@/components/features/ContactModal';
import { useAuthStore } from '@/store/useAuthStore';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { api } from '@/lib/api';

export function Navbar() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user, isAuthenticated, clearAuth } = useAuthStore();

  const [showLogin, setShowLogin] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Listen for custom event from Home cards / api 401 handler
  useEffect(() => {
    const handler = () => setShowLogin(true);
    window.addEventListener('open-login-modal', handler);
    return () => window.removeEventListener('open-login-modal', handler);
  }, []);

  // Open login modal if ?auth=1 or ?session=expired is in the URL, then clean it up.
  // If ?next= is present, navigate there after a successful login.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const needsLogin = (sp.get('auth') === '1' || sp.get('session') === 'expired') && !isAuthenticated;
    if (needsLogin) {
      const next = sp.get('next') ?? '';
      setShowLogin(true);
      // Remove the query params from the URL without a page reload
      const clean = new URL(window.location.href);
      clean.searchParams.delete('auth');
      clean.searchParams.delete('session');
      clean.searchParams.delete('next');
      window.history.replaceState({}, '', clean.toString());
      // After login, navigate to the originally requested page
      if (next) {
        const redirectAfterLogin = () => {
          router.push(next);
          window.removeEventListener('user-logged-in', redirectAfterLogin);
        };
        window.addEventListener('user-logged-in', redirectAfterLogin);
      }
    }
  }, [isAuthenticated, router]);

  const handleLogout = async () => {
    try { await api.post('/api/auth/logout', {}); } catch { /* non-fatal */ }
    clearAuth();
    qc.clear();
    setMobileOpen(false);
    router.push('/');
  };

  const handleGuestNavClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileOpen(false);
    setShowLogin(true);
  };

  const isSuperAdmin = user?.role === 'superadmin';
  const displayName = isSuperAdmin ? 'Admin' : (user?.full_name ?? '');
  const initials = isSuperAdmin
    ? 'A'
    : displayName
      ? displayName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
      : '?';

  const pathname = usePathname();

  /** Returns active-link classes when the href matches the current path */
  const navLinkClass = (href: string) => {
    const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));
    return `text-sm transition-colors ${isActive ? 'text-white font-medium' : 'text-gray-400 hover:text-white'}`;
  };

  return (
    <>
      <nav
        className="sticky top-0 z-50 border-b px-4 sm:px-6 py-3 mb-8 backdrop-blur-sm"
        style={{ background: 'rgba(11,15,26,0.85)', borderColor: 'var(--border)' }}
        role="navigation"
        aria-label="Main navigation"
      >
        <div className="container mx-auto flex justify-between items-center gap-6">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 flex-shrink-0" onClick={() => setMobileOpen(false)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="CodexCampus logo" className="h-8 w-auto" width={32} height={32} />
            <span className="text-base font-semibold tracking-tight text-white">CodexCampus</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-5">
            {isAuthenticated ? (
              <>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" className="text-sm text-gray-400 hover:text-white transition-colors">Blog</a>
                <Link href="/explore" className={navLinkClass('/explore')} aria-current={pathname === '/explore' ? 'page' : undefined}>Explore Vault</Link>
                {user?.role === 'faculty' ? (
                  <Link href="/dashboard?tab=department" className={navLinkClass('/dashboard')} aria-current={pathname === '/dashboard' ? 'page' : undefined}>Department Projects</Link>
                ) : (
                  <Link href="/add-to-vault" className={navLinkClass('/add-to-vault')} aria-current={pathname === '/add-to-vault' ? 'page' : undefined}>Add to Vault</Link>
                )}
                <Link
                  href="/dashboard"
                  title="My Dashboard"
                  className="flex items-center gap-2 rounded-full pl-1 pr-3 py-1 transition-colors hover:bg-white/5"
                  style={{ border: '1px solid var(--border)' }}
                >
                  <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-xs font-semibold text-white" aria-hidden="true">
                    {initials}
                  </div>
                  <span className="text-sm font-medium max-w-[100px] truncate">{isSuperAdmin ? 'Admin' : (displayName.split(' ')[0] || 'Me')}</span>
                  {!isSuperAdmin && user?.is_verified && user.verification_type && (
                    <VerifiedBadge type={user.verification_type} size={13} />
                  )}
                </Link>
                <button
                  onClick={handleLogout}
                  title="Logout"
                  className="p-1.5 rounded-md text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  aria-label="Logout"
                >
                  <LogOut size={16} aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <a href="/explore" onClick={handleGuestNavClick} className="text-sm text-gray-400 hover:text-white transition-colors">Explore Vault</a>
                <a href="/add-to-vault" onClick={handleGuestNavClick} className="text-sm text-gray-400 hover:text-white transition-colors">Add to Vault</a>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" className="text-sm text-gray-400 hover:text-white transition-colors">Blog</a>
                <button onClick={() => setShowContact(true)} className="text-sm text-gray-400 hover:text-white transition-colors">Contact Us</button>
                <button
                  onClick={() => setShowLogin(true)}
                  className="text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 px-4 py-1.5 rounded-md transition-colors"
                >
                  Login
                </button>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2 rounded-md hover:bg-white/5 transition-colors"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden mt-3 pt-4 pb-2 space-y-0.5" style={{ borderTop: '1px solid var(--border)' }}>
            {isAuthenticated ? (
              <>
                <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 px-3 py-2.5 mb-1 rounded-lg hover:bg-white/5 transition-colors">
                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-sm font-semibold text-white flex-shrink-0" aria-hidden="true">{initials}</div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{isSuperAdmin ? 'Admin' : displayName}</p>
                    {!isSuperAdmin && <p className="text-xs text-gray-500 truncate">{user?.email}</p>}
                  </div>
                </Link>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300"><Rss size={14} className="text-gray-500" aria-hidden="true" /><span>Blog</span></a>
                <Link href="/explore" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300"><BookOpen size={14} className="text-gray-500" aria-hidden="true" /><span>Explore Vault</span></Link>
                {user?.role === 'faculty' ? (
                  <Link href="/dashboard?tab=department" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300"><BarChart3 size={14} className="text-gray-500" aria-hidden="true" /><span>Department Projects</span></Link>
                ) : (
                  <Link href="/add-to-vault" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300"><FolderOpen size={14} className="text-gray-500" aria-hidden="true" /><span>Add to Vault</span></Link>
                )}
                <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300"><User size={14} className="text-gray-500" aria-hidden="true" /><span>My Dashboard</span></Link>
                {user?.role !== 'faculty' && (
                  <Link href="/dashboard?tab=handovers" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300"><FolderOpen size={14} className="text-gray-500" aria-hidden="true" /><span>Handed Over Projects</span></Link>
                )}
                <Link href="/dashboard?tab=saved" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300"><Bookmark size={14} className="text-gray-500" aria-hidden="true" /><span>Saved Projects</span></Link>
                <div className="pt-2 mt-1" style={{ borderTop: '1px solid var(--border)' }}>
                  <button onClick={handleLogout} className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors text-sm"><LogOut size={14} aria-hidden="true" /><span>Logout</span></button>
                </div>
              </>
            ) : (
              <>
                <a href="/explore" onClick={handleGuestNavClick} className="block px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300">Explore Vault</a>
                <a href="/add-to-vault" onClick={handleGuestNavClick} className="block px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300">Add to Vault</a>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300">Blog</a>
                <button onClick={() => { setMobileOpen(false); setShowContact(true); }} className="block w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-sm text-gray-300">Contact Us</button>
                <div className="pt-2 mt-1" style={{ borderTop: '1px solid var(--border)' }}>
                  <button onClick={() => { setMobileOpen(false); setShowLogin(true); }} className="w-full bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 rounded-md transition-colors font-medium text-sm">Login</button>
                </div>
              </>
            )}
          </div>
        )}
      </nav>

      <LoginModal isOpen={showLogin} onClose={() => setShowLogin(false)} />
      <ContactModal isOpen={showContact} onClose={() => setShowContact(false)} />
    </>
  );
}
