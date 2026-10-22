import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Menu, X, BookOpen, LogOut, FolderOpen, Bookmark, User, BarChart3, ShieldCheck, Rss } from 'lucide-react';
import LoginModal from './LoginModal';
import ContactModal from './ContactModal';
import { getValidToken, api } from '../utils/api';

interface StoredUser {
  fullName?: string;
  full_name?: string;
  role?: string;
  email?: string;
}

const Navbar = () => {
  const navigate = useNavigate();
  const token = getValidToken();
  const user = ((): StoredUser | null => {
    try {
      const raw = localStorage.getItem('user');
      const u = raw ? (JSON.parse(raw) as StoredUser) : null;
      if (!u) return null;
      return { ...u, fullName: u.fullName ?? u.full_name ?? '' };
    } catch { return null; }
  })();

  const [showLogin, setShowLogin] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Listen for custom event from Home cards / ProtectedRoute
  useEffect(() => {
    const handler = () => setShowLogin(true);
    window.addEventListener('open-login-modal', handler);
    return () => window.removeEventListener('open-login-modal', handler);
  }, []);

  const qc = useQueryClient();
  const handleLogout = async () => {
    // Clear the HttpOnly cookie on the server first, then wipe local state
    try { await api.post('/api/auth/logout', {}); } catch { /* non-fatal */ }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    qc.clear(); // wipe React Query cache so stale data isn't shown on re-login
    setMobileOpen(false);
    navigate('/');
    window.location.reload();
  };

  // Guest clicks a nav link — open login modal instead of navigating
  const handleGuestNavClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileOpen(false);
    setShowLogin(true);
  };

  const isSuperAdmin = user?.role === 'superadmin';
  const displayName = isSuperAdmin ? 'Admin' : (user?.fullName ?? '');
  const initials = isSuperAdmin
    ? 'A'
    : user?.fullName
      ? user.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
      : '?';

  return (
    <>
      <nav className="glass px-4 sm:px-6 py-4 mb-8">
        <div className="container mx-auto flex justify-between items-center">

          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2 flex-shrink-0" onClick={() => setMobileOpen(false)}>
            <img src="/logo.png" alt="CodexCampus" className="h-9 w-auto" />
            <span className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-400">CodexCampus</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center space-x-6">
            {token ? (
              <>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" className="hover:text-cyan-400 transition text-sm font-medium">Blog</a>
                <Link to="/explore" className="hover:text-cyan-400 transition text-sm font-medium">Explore Vault</Link>
                {user?.role === 'faculty' ? (
                  <Link to="/dashboard?tab=department" className="hover:text-cyan-400 transition text-sm font-medium">Department Projects</Link>
                ) : (
                  <Link to="/add-to-vault" className="hover:text-cyan-400 transition text-sm font-medium">Add to Vault</Link>
                )}
                {isSuperAdmin && (
                  <Link to="/admin" className="flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition text-sm font-medium">
                    <ShieldCheck size={14} />Admin Panel
                  </Link>
                )}

                {/* Avatar → direct link to dashboard */}
                <Link
                  to="/dashboard"
                  title="My Dashboard"
                  className="flex items-center space-x-2 bg-slate-800/60 hover:bg-slate-700/60 border border-slate-700 rounded-full pl-1 pr-3 py-1 transition"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-cyan-400 to-blue-500 flex items-center justify-center text-xs font-bold text-white">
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
                <button onClick={() => setShowContact(true)} className="hover:text-cyan-400 transition text-sm font-medium">
                  Contact Us
                </button>
                <button
                  onClick={() => setShowLogin(true)}
                  className="bg-cyan-500/20 text-cyan-300 px-5 py-2 rounded-lg hover:bg-cyan-500/40 transition font-medium text-sm"
                >
                  Login
                </button>
              </>
            )}
          </div>

          {/* Mobile: hamburger button */}
          <button
            className="md:hidden p-2 rounded-lg hover:bg-white/5 transition"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden mt-3 border-t border-slate-700/50 pt-4 pb-2 space-y-1">
            {token ? (
              <>
                {/* Profile header — tapping goes to dashboard */}
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center space-x-3 px-3 py-2 mb-2 rounded-lg hover:bg-white/5 transition"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-cyan-400 to-blue-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{isSuperAdmin ? 'Admin' : user?.fullName}</p>
                    {!isSuperAdmin && <p className="text-xs text-gray-400 truncate">{user?.email}</p>}
                  </div>
                </Link>

                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">
                  <Rss size={15} className="text-cyan-400" /><span>Blog</span>
                </a>
                <Link to="/explore" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">
                  <BookOpen size={15} className="text-cyan-400" /><span>Explore Vault</span>
                </Link>
                {user?.role === 'faculty' ? (
                  <Link to="/dashboard?tab=department" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">
                    <BarChart3 size={15} className="text-indigo-400" /><span>Department Projects</span>
                  </Link>
                ) : (
                  <Link to="/add-to-vault" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">
                    <FolderOpen size={15} className="text-blue-400" /><span>Add to Vault</span>
                  </Link>
                )}
                {isSuperAdmin && (
                  <Link to="/admin" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-amber-500/10 transition text-sm text-amber-300">
                    <ShieldCheck size={15} className="text-amber-400" /><span>Admin Panel</span>
                  </Link>
                )}
                <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">
                  <User size={15} className="text-cyan-400" /><span>My Dashboard</span>
                </Link>
                {user?.role !== 'faculty' && (
                  <Link to="/dashboard?tab=handovers" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">
                    <FolderOpen size={15} className="text-blue-400" /><span>Handed Over Projects</span>
                  </Link>
                )}
                <Link to="/dashboard?tab=saved" onClick={() => setMobileOpen(false)} className="flex items-center space-x-2 px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">
                  <Bookmark size={15} className="text-purple-400" /><span>Saved Projects</span>
                </Link>
                <div className="pt-2 border-t border-slate-700/50">
                  <button onClick={handleLogout} className="flex items-center space-x-2 w-full px-3 py-2.5 rounded-lg text-red-400 hover:bg-red-500/10 transition text-sm">
                    <LogOut size={15} /><span>Logout</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <a href="/explore" onClick={handleGuestNavClick} className="block px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">Explore Vault</a>
                <a href="/add-to-vault" onClick={handleGuestNavClick} className="block px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">Add to Vault</a>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">Blog</a>
                <button onClick={() => { setMobileOpen(false); setShowContact(true); }} className="block w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/5 transition text-sm">Contact Us</button>
                <div className="pt-2 border-t border-slate-700/50">
                  <button onClick={() => { setMobileOpen(false); setShowLogin(true); }} className="w-full bg-cyan-500/20 text-cyan-300 px-5 py-2.5 rounded-lg hover:bg-cyan-500/40 transition font-medium text-sm">
                    Login
                  </button>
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
};

export default Navbar;
