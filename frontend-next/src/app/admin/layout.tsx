'use client';
// ================================================================
// CodexCampus — Admin Layout
// Full-height dark sidebar layout. No link back to public site.
// Role gate: if not superadmin, redirect to /dashboard.
// ================================================================
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { AdminSidebar } from '@/components/features/admin/AdminSidebar';
import { Menu, X } from 'lucide-react';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, hydrate } = useAuthStore();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [checked, setChecked] = useState(false);

  // Hydrate on mount, then mark as checked in a separate effect so the
  // redirect effect runs after hydration is complete.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    // Wait one tick after hydrate() has updated the store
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
        <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#0b0f1a]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar — always visible on lg+, slide-in on mobile */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-30 w-56 flex-shrink-0
          transform transition-transform duration-200
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:relative lg:translate-x-0 lg:flex lg:flex-col
        `}
      >
        <AdminSidebar onNavClick={() => setSidebarOpen(false)} />
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 bg-[#121929] border-b border-white/[0.07]">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-gray-400 hover:text-white transition"
            aria-label="Open navigation"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <span className="text-sm font-semibold text-white">CodexCampus Admin</span>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
