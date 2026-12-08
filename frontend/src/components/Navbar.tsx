import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Bookmark, User, BarChart3, ShieldCheck, Home, PlusCircle, Rss } from 'lucide-react';
import LoginModal from './LoginModal';
import ContactModal from './ContactModal';
import { getValidToken } from '../utils/api';

interface StoredUser {
  fullName?: string;
  full_name?: string;
  role?: string;
  email?: string;
}

const Navbar = () => {
  const location = useLocation();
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

  // Listen for custom event from Home cards / ProtectedRoute
  useEffect(() => {
    const handler = () => setShowLogin(true);
    window.addEventListener('open-login-modal', handler);
    return () => window.removeEventListener('open-login-modal', handler);
  }, []);

  const isSuperAdmin = user?.role === 'superadmin';
  const isFaculty = user?.role === 'faculty';
  const displayName = isSuperAdmin ? 'Admin' : (user?.fullName ?? '');
  const initials = isSuperAdmin
    ? 'A'
    : user?.fullName
      ? user.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
      : '?';

  const isActive = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');

  // Mobile bottom nav items — most useful actions in thumb zone (Fitts's Law)
  const mobileNavItems = token
    ? [
        { to: '/', icon: Home, label: 'Home', exact: true },
        { to: '/explore', icon: BookOpen, label: 'Explore' },
        ...(isFaculty
          ? [{ to: '/dashboard?tab=department', icon: BarChart3, label: 'Dept', href: '/dashboard' }]
          : [{ to: '/add-to-vault', icon: PlusCircle, label: 'Add', href: '/add-to-vault' }]
        ),
        { to: '/dashboard?tab=saved', icon: Bookmark, label: 'Saved', href: '/dashboard' },
        { to: '/dashboard', icon: User, label: 'Profile' },
      ]
    : [
        { to: '/', icon: Home, label: 'Home', exact: true },
      ];

  return (
    <>
      {/* ── Top Navbar ───────────────────────────────────────────────────── */}
      <nav className="glass px-4 sm:px-6 py-4 mb-8">
        <div className="container mx-auto flex justify-between items-center">

          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2 flex-shrink-0">
            <img src="/logo.png" alt="CodexCampus" className="h-9 w-auto" />
            <span className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-400">CodexCampus</span>
          </Link>

          {/* Desktop nav — hidden on mobile */}
          <div className="hidden md:flex items-center space-x-6">
            {token ? (
              <>
                <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" className="hover:text-cyan-400 transition text-sm font-medium">Blog</a>
                <Link to="/explore" className="hover:text-cyan-400 transition text-sm font-medium">Explore Vault</Link>
                {isFaculty ? (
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
                <a href="/explore" onClick={(e) => { e.preventDefault(); setShowLogin(true); }} className="hover:text-cyan-400 transition text-sm font-medium">Explore Vault</a>
                <a href="/add-to-vault" onClick={(e) => { e.preventDefault(); setShowLogin(true); }} className="hover:text-cyan-400 transition text-sm font-medium">Add to Vault</a>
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

          {/* Mobile: show login button for guests, nothing for logged-in (bottom nav handles it) */}
          {!token && (
            <button
              onClick={() => setShowLogin(true)}
              className="md:hidden bg-cyan-500/20 text-cyan-300 px-4 py-2 rounded-lg hover:bg-cyan-500/40 transition font-medium text-sm"
            >
              Login
            </button>
          )}
          {token && (
            <div className="md:hidden flex items-center">
              {isSuperAdmin && (
                <Link to="/admin" className="flex items-center gap-1 text-amber-300 text-xs font-medium px-2 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <ShieldCheck size={13} /> Admin
                </Link>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* ── Mobile Bottom Navigation Bar (Fitts's Law — thumb zone) ───────── */}
      {token && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 pb-safe">
          <div className="flex items-center justify-around px-2 py-2">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const activePath = 'href' in item ? item.href! : item.to.split('?')[0];
              const active = 'exact' in item && item.exact
                ? location.pathname === '/'
                : isActive(activePath);
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition min-w-[52px] ${
                    active
                      ? 'text-cyan-400'
                      : 'text-gray-500 hover:text-gray-300'
                  }`}
                >
                  <Icon size={22} strokeWidth={active ? 2.5 : 1.8} />
                  <span className="text-[10px] font-medium leading-none">{item.label}</span>
                  {active && (
                    <span className="mt-0.5 w-1 h-1 rounded-full bg-cyan-400" />
                  )}
                </Link>
              );
            })}
            {/* Blog shortcut */}
            <a
              href="https://blog.codexcampus.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition min-w-[52px] text-gray-500 hover:text-gray-300"
            >
              <Rss size={22} strokeWidth={1.8} />
              <span className="text-[10px] font-medium leading-none">Blog</span>
            </a>
          </div>
        </nav>
      )}

      {/* Guest mobile bottom bar */}
      {!token && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 pb-safe">
          <div className="flex items-center justify-around px-2 py-2">
            <Link
              to="/"
              className={`flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-xl transition ${location.pathname === '/' ? 'text-cyan-400' : 'text-gray-500'}`}
            >
              <Home size={22} strokeWidth={location.pathname === '/' ? 2.5 : 1.8} />
              <span className="text-[10px] font-medium">Home</span>
              {location.pathname === '/' && <span className="mt-0.5 w-1 h-1 rounded-full bg-cyan-400" />}
            </Link>
            <button
              onClick={() => setShowLogin(true)}
              className="flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-xl transition text-gray-500 hover:text-gray-300"
            >
              <BookOpen size={22} strokeWidth={1.8} />
              <span className="text-[10px] font-medium">Explore</span>
            </button>
            <button
              onClick={() => setShowLogin(true)}
              className="flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-xl transition text-gray-500 hover:text-gray-300"
            >
              <User size={22} strokeWidth={1.8} />
              <span className="text-[10px] font-medium">Profile</span>
            </button>
            <a
              href="https://blog.codexcampus.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-xl transition text-gray-500 hover:text-gray-300"
            >
              <Rss size={22} strokeWidth={1.8} />
              <span className="text-[10px] font-medium">Blog</span>
            </a>
          </div>
        </nav>
      )}

      <LoginModal isOpen={showLogin} onClose={() => setShowLogin(false)} />
      <ContactModal isOpen={showContact} onClose={() => setShowContact(false)} />
    </>
  );
};

export default Navbar;
