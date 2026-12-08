'use client';
// ================================================================
// DashboardClient — Next.js port of Dashboard
// Key changes from Vite version:
//   - useNavigate/Link (react-router) → useRouter/Link (next)
//   - localStorage → useAuthStore
//   - import paths updated
// ================================================================
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  User, FolderOpen, Bookmark, LogOut, Pencil, ExternalLink,
  BookOpen, type LucideIcon, CheckCircle, X,
} from 'lucide-react';
import { api, BASE_URL, getValidToken } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import type { UserRole } from '@/types';

interface UserProfile {
  id: number; full_name: string; email: string;
  mobile?: string; role: UserRole; college_name?: string;
  course?: string; branch?: string; grad_year?: number;
}

interface Project {
  id: number; title: string; description?: string;
  status?: string; live_link?: string; doc_url?: string;
  tech_stacks?: string[]; lead_author_id?: number;
}

const statusColors: Record<string, string> = {
  'Handover Ready': 'bg-emerald-500/20 text-emerald-300',
  'Need Maintainers': 'bg-yellow-500/20 text-yellow-300',
  'Active FYP': 'bg-blue-500/20 text-blue-300',
};

function ProjectCard({ project: p }: { project: Project }) {
  return (
    <div className="glass rounded-xl p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-white text-sm">{p.title}</h3>
        {p.status && <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${statusColors[p.status] ?? 'bg-slate-700 text-gray-300'}`}>{p.status}</span>}
      </div>
      {p.description && <p className="text-gray-400 text-xs line-clamp-2">{p.description}</p>}
      {p.tech_stacks && p.tech_stacks.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {p.tech_stacks.slice(0, 5).map((t) => <span key={t} className="text-xs bg-slate-700/60 text-gray-300 px-2 py-0.5 rounded-full">{t}</span>)}
        </div>
      )}
      <div className="flex items-center gap-3 pt-1">
        {p.live_link && (
          <a href={p.live_link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-cyan-400 hover:underline">
            <ExternalLink size={11} aria-hidden="true" /> Live Demo
          </a>
        )}
        {p.doc_url && (
          <button
            onClick={async () => {
              const token = localStorage.getItem('token');
              const res = await fetch(`${BASE_URL}/api/projects/${p.id}/doc`, { headers: { Authorization: `Bearer ${token ?? ''}` } });
              const { url } = await res.json() as { url: string };
              if (url) window.open(url, '_blank');
            }}
            className="flex items-center gap-1 text-xs text-blue-400 hover:underline"
          >
            📄 View Report
          </button>
        )}
      </div>
    </div>
  );
}

export function DashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { user, isAuthenticated, clearAuth } = useAuthStore();
  const tab = searchParams.get('tab') ?? 'profile';

  useEffect(() => {
    if (!isAuthenticated && !getValidToken()) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
      router.push('/');
    }
  }, [isAuthenticated, router]);

  const { data: profileData, isLoading: profileLoading } = useQuery<{ user: UserProfile }>({
    queryKey: ['profile'],
    queryFn: () => api.get('/api/users/me'),
    enabled: isAuthenticated,
  });

  const { data: projectsData, isLoading: projectsLoading } = useQuery<{ projects: Project[] }>({
    queryKey: ['my-projects'],
    queryFn: () => api.get('/api/projects/me'),
    enabled: isAuthenticated && tab === 'handovers',
  });

  const { data: savedData, isLoading: savedLoading } = useQuery<{ saved: Project[] }>({
    queryKey: ['saved'],
    queryFn: () => api.get('/api/users/saved'),
    enabled: isAuthenticated && tab === 'saved',
  });

  const removeSavedMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/api/users/saved/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['saved'] }),
  });

  const handleLogout = async () => {
    try { await api.post('/api/auth/logout', {}); } catch { /* non-fatal */ }
    clearAuth();
    qc.clear();
    router.push('/');
  };

  const profile = profileData?.user;
  const displayName = profile?.full_name ?? (user?.fullName ?? user?.full_name ?? '');
  const initials = displayName
    ? displayName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User, color: 'text-cyan-400' },
    { id: 'handovers', label: 'My Projects', icon: FolderOpen, color: 'text-blue-400' },
    { id: 'saved', label: 'Saved', icon: Bookmark, color: 'text-purple-400' },
  ];

  if (!isAuthenticated) return null;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Avatar header */}
      <div className="glass rounded-2xl p-6 flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-cyan-400 to-blue-500 flex items-center justify-center text-xl font-bold text-white flex-shrink-0" aria-hidden="true">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-white truncate">{displayName || 'Loading...'}</h1>
          <p className="text-sm text-gray-400">{profile?.email}</p>
          {profile?.college_name && <p className="text-xs text-gray-500 mt-0.5">{profile.college_name}</p>}
        </div>
        <button onClick={handleLogout} title="Logout" className="flex items-center gap-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 px-3 py-2 rounded-lg transition text-sm">
          <LogOut size={15} aria-hidden="true" /> <span className="hidden sm:inline">Logout</span>
        </button>
      </div>

      {/* Tabs */}
      <nav className="flex gap-1 glass rounded-xl p-1" aria-label="Dashboard tabs" role="tablist">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/dashboard?tab=${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition ${tab === t.id ? 'bg-slate-700 text-white' : 'text-gray-400 hover:text-white hover:bg-slate-800'}`}
          >
            <t.icon size={15} aria-hidden="true" className={tab === t.id ? t.color : ''} />
            {t.label}
          </Link>
        ))}
      </nav>

      {/* Profile Tab */}
      {tab === 'profile' && (
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">Profile Details</h2>
          {profileLoading ? (
            <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-10 bg-slate-800 rounded-lg animate-pulse" />)}</div>
          ) : profile ? (
            <dl className="space-y-3 text-sm">
              {[
                { label: 'Full Name', value: profile.full_name },
                { label: 'Email', value: profile.email },
                { label: 'Mobile', value: profile.mobile ?? 'Not set' },
                { label: 'Role', value: profile.role },
                { label: 'College', value: profile.college_name },
                { label: 'Course', value: profile.course },
                { label: 'Branch', value: profile.branch },
                { label: 'Grad Year', value: profile.grad_year?.toString() },
              ].filter((r) => r.value).map((r) => (
                <div key={r.label} className="flex items-center gap-3">
                  <dt className="text-gray-500 w-24 flex-shrink-0">{r.label}</dt>
                  <dd className="text-white">{r.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      )}

      {/* My Projects Tab */}
      {tab === 'handovers' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-white">My Projects</h2>
          {projectsLoading ? (
            <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="h-32 bg-slate-800 rounded-xl animate-pulse" />)}</div>
          ) : !projectsData?.projects?.length ? (
            <div className="glass rounded-2xl p-10 text-center space-y-4">
              <BookOpen size={40} className="text-gray-600 mx-auto" aria-hidden="true" />
              <p className="text-gray-400">You haven&apos;t added any projects yet.</p>
              <Link href="/add-to-vault" className="inline-block bg-gradient-to-r from-cyan-500 to-blue-500 text-white px-6 py-3 rounded-lg font-semibold hover:opacity-90 transition">
                Add Your First Project
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {projectsData.projects.map((p) => <ProjectCard key={p.id} project={p} />)}
            </div>
          )}
        </div>
      )}

      {/* Saved Tab */}
      {tab === 'saved' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-white">Saved Projects</h2>
          {savedLoading ? (
            <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="h-32 bg-slate-800 rounded-xl animate-pulse" />)}</div>
          ) : !savedData?.saved?.length ? (
            <div className="glass rounded-2xl p-10 text-center space-y-4">
              <Bookmark size={40} className="text-gray-600 mx-auto" aria-hidden="true" />
              <p className="text-gray-400">No saved projects yet.</p>
              <Link href="/explore" className="inline-block bg-gradient-to-r from-cyan-500 to-blue-500 text-white px-6 py-3 rounded-lg font-semibold hover:opacity-90 transition">
                Explore Vault
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {savedData.saved.map((p) => (
                <div key={p.id} className="relative">
                  <ProjectCard project={p} />
                  <button
                    onClick={() => removeSavedMutation.mutate(p.id)}
                    className="absolute top-3 right-3 text-gray-500 hover:text-red-400 transition"
                    aria-label="Remove from saved"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
