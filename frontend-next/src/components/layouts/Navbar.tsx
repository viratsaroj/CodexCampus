'use client';
// ================================================================
// CodexCampus — Navbar (Client Component)
// Auth-aware, mobile menu, login modal trigger
// ================================================================
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  Menu, X, BookOpen, LogOut, FolderOpen, Bookmark,
  User, BarChart3, ShieldCheck, Rss,
} from 'lucide-react';
import { LoginModal } from '@/components/features/LoginModal';
import { ContactModal } from '@/components/features/ContactModal';
import { useAuthStore } from '@/store/useAuthStore';
import { api } from '@/lib/api';

export function Navbar() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user, isAuthenticated, clearAuth } = useAuthStore();

  const [showLogin, setShowLogin] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Listen for custom event from Home cards / middleware redirect
  useEffect(() => {
    const handler = () => setShowLogin(true);
    window.addEventListener('open-login-modal', handler);
    return () => window.removeEventListener('open-login-modal', handler);
  }, []);

  // Open login modal if ?auth=1 is in URL (redirected from middleware)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('auth') === '1' && !isAuthenticated) {
        setShowLogin(true);
      }
    }
  }, [isAuthenticated]);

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
  const displayName = isSuperAdmin ? 'Admin' : (user?.fullName ?? user?.full_name ?? '');
  const initials = isSuperAdmin
    ? 'A'
    : displayName
      ? displayName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
      : '?';

  return (
    <>
      <nav className="glass px-4 sm:px-6 py-4 mb-8" role="navigation" aria-label="Main navigation">
        <div className="container mx-auto flex justify-between items-center">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2 flex-shrink-0" onClick={() => setMobileOpen(false)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="CodexCampus logo" className="h-9 w-auto" width={36} height={36} />
            <span className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-400">
              CodexCampus
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center space-x-6">
            {isAuthenticated ? (
              <>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" className="hover:text-cyan-400 transition text-sm font-medium">Blog</a>
                <Link href="/explore" className="hover:text-cyan-400 transition text-sm font-medium">Explore Vault</Link>
                {user?.role === 'faculty' ? (
                  <Link href="/dashboard?tab=department" className="hover:text-cyan-400 transition text-sm font-medium">Department Projects</Link>
                ) : (
                  <Link href="/add-to-vault" className="hover:text-cyan-400 transition text-sm font-medium">Add to Vault</Link>
                )}
                {isSuperAdmin && (
                  <Link href="/admin" className="flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition text-sm font-medium">
                    <ShieldCheck size={14} aria-hidden="true" />Admin Panel
                  </Link>
                )}
                <Link
                  href="/dashboard"
                  title="My Dashboard"
                  className="flex items-center space-x-2 bg-slate-800/60 hover:bg-slate-700/60 border border-slate-700 rounded-full pl-1 pr-3 py-1 transition"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-cyan-400 to-blue-500 flex items-center justify-center text-xs font-bold text-white" aria-hidden="true">
                    {initials}
                  </div>
                  <span className="text-sm font-medium max-w-[100px] truncate">{isSuperAdmin ? 'Admin' : (displayName.split(' ')[0] || 'Me')}</span>
                </Link>
              </>
            ) : (
              <>
                <a href="/explore" onClick={handleGuestNavClick} className="hover:text-cyan-400 transition text-sm font-medium">Explore Vault</a>
                <a href="/add-to-vault" onClick={handleGuestNavClick} className="hover:text-cyan-400 transition text-sm font-medium">Add to Vault</a>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" className="hover:text-cyan-400 transition text-sm font-medium">Blog</a>
                <button onClick={() => setShowContact(true)} className="hover:text-cyan-400 transition text-sm font-medium">Contact Us</button>
                <button
                  onClick={() => setShowLogin(true)}
                  className="bg-cyan-500/20 text-cyan-300 px-5 py-2 rounded-lg hover:bg-cyan-500/40 transition font-medium text-sm"
                >
                  Login
                </button>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2 rounded-lg hover:bg-white/5 transition"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden mt-3 border-t border-slate-700/50 pt-4 pb-2 space-y-1">
            {isAuthenticated ? (
              <>
                <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center space-x-3 px-3 py-2 mb-2 rounded-lg hover:bg-white/5 transition">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-cyan-400 to-blue-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0" aria-hidden="true">{initials}</div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{isSuperAdmin ? 'Admin' : displayName}</p>
                    {!isSuperAdmin && <p className="text-xs text-gray-400 truncate">{user?.email}</p>}
                  </div>
                </Link>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm"><Rss size={15} className="text-cyan-400" aria-hidden="true" /><span>Blog</span></a>
                <Link href="/explore" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm"><BookOpen size={15} className="text-cyan-400" aria-hidden="true" /><span>Explore Vault</span></Link>
                {user?.role === 'faculty' ? (
                  <Link href="/dashboard?tab=department" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm"><BarChart3 size={15} className="text-indigo-400" aria-hidden="true" /><span>Department Projects</span></Link>
                ) : (
                  <Link href="/add-to-vault" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm"><FolderOpen size={15} className="text-blue-400" aria-hidden="true" /><span>Add to Vault</span></Link>
                )}
                {isSuperAdmin && (
                  <Link href="/admin" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-amber-500/10 transition text-sm text-amber-300"><ShieldCheck size={15} className="text-amber-400" aria-hidden="true" /><span>Admin Panel</span></Link>
                )}
                <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm"><User size={15} className="text-cyan-400" aria-hidden="true" /><span>My Dashboard</span></Link>
                {user?.role !== 'faculty' && (
                  <Link href="/dashboard?tab=handovers" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm"><FolderOpen size={15} className="text-blue-400" aria-hidden="true" /><span>Handed Over Projects</span></Link>
                )}
                <Link href="/dashboard?tab=saved" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm"><Bookmark size={15} className="text-purple-400" aria-hidden="true" /><span>Saved Projects</span></Link>
                <div className="pt-2 border-t border-slate-700/50">
                  <button onClick={handleLogout} className="flex items-center space-x-2 w-full px-3 py-2.5 rounded-lg text-red-400 hover:bg-red-500/10 transition text-sm"><LogOut size={15} aria-hidden="true" /><span>Logout</span></button>
                </div>
              </>
            ) : (
              <>
                <a href="/explore" onClick={handleGuestNavClick} className="block px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">Explore Vault</a>
                <a href="/add-to-vault" onClick={handleGuestNavClick} className="block px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">Add to Vault</a>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">Blog</a>
                <button onClick={() => { setMobileOpen(false); setShowContact(true); }} className="block w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">Contact Us</button>
                <div className="pt-2 border-t border-slate-700/50">
                  <button onClick={() => { setMobileOpen(false); setShowLogin(true); }} className="w-full bg-cyan-500/20 text-cyan-300 px-5 py-2.5 rounded-lg hover:bg-cyan-500/40 transition font-medium text-sm">Login</button>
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
