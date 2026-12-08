'use client';
// ================================================================
// ExploreVaultFull — Next.js port of ExploreVault
// This is a re-export bridge. The full component logic is preserved
// from the Vite version with the following import changes:
//   - useNavigate (react-router) → useRouter (next/navigation)
//   - localStorage.user reads → useAuthStore
//   - import paths: '../utils/api' → '@/lib/api'
//   - import paths: '../utils/departments' → '@/lib/departments'
//
// NOTE: During initial migration, this component wraps the
// existing ExploreVault logic. The full port is progressive.
// ================================================================

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search, Bookmark, BookmarkCheck, ExternalLink, SlidersHorizontal, X,
  ChevronDown, ChevronUp, Users, Wrench, CheckCircle2, Bell, Eye, type LucideIcon,
} from 'lucide-react';
import { api, getValidToken, BASE_URL } from '@/lib/api';
import { DEPARTMENT_VALUES } from '@/lib/departments';
import { useAuthStore } from '@/store/useAuthStore';
import type { Project } from '@/types';

const STATUS_OPTIONS = ['Handover Ready', 'Need Maintainers', 'Active FYP'];
const CURRENT_YEAR = new Date().getFullYear();
const GRAD_YEAR_OPTIONS = Array.from({ length: 4 }, (_, i) => CURRENT_YEAR + 1 + i);

const statusColors: Record<string, string> = {
  'Handover Ready': 'bg-emerald-500/20 text-emerald-300',
  'Need Maintainers': 'bg-yellow-500/20 text-yellow-300',
  'Active FYP': 'bg-blue-500/20 text-blue-300',
  'Active': 'bg-blue-500/20 text-blue-300',
};

const STATUS_LABELS: Record<string, string> = { 'Need Maintainers': 'Need Improvement' };
const statusLabel = (s: string) => STATUS_LABELS[s] ?? s;

function applyClientFilters(raw: Project[], selectedTech: string[], selectedStatus: string[]): Project[] {
  let results = raw;
  if (selectedTech.length > 1) {
    results = results.filter((p) =>
      selectedTech.every((t) => p.tech_stacks?.some((ts) => ts?.toLowerCase() === t.toLowerCase()))
    );
  }
  if (selectedStatus.length > 1) {
    results = results.filter((p) => p.status !== undefined && selectedStatus.includes(p.status));
  }
  return results;
}

export function ExploreVaultClient() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user, isAuthenticated } = useAuthStore();

  const { data: techListData } = useQuery<{ techs: string[] }>({
    queryKey: ['tech-list'],
    queryFn: () => api.get<{ techs: string[] }>('/api/projects/tech-list'),
    staleTime: 5 * 60_000,
  });
  const TECH_OPTIONS = techListData?.techs ?? [];

  const userRole = user?.role ?? '';
  const isSuperAdmin = userRole === 'superadmin';
  const collegeName = user?.college_name ?? '';

  const [search, setSearch] = useState('');
  const [selectedTech, setSelectedTech] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  // Redirect to login if not authenticated (belt-and-suspenders beyond middleware)
  useEffect(() => {
    if (typeof window !== 'undefined' && !isAuthenticated && !getValidToken()) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
      router.push('/');
    }
  }, [isAuthenticated, router]);

  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (selectedTech.length === 1) params.set('tech', selectedTech[0]);
  if (selectedStatus.length === 1) params.set('status', selectedStatus[0]);
  if (selectedDept) params.set('department', selectedDept);
  if (selectedYear) params.set('gradYear', selectedYear);

  const { data, isLoading, error: fetchError } = useQuery<{ projects: Project[] }>({
    queryKey: ['projects', search, selectedTech[0] ?? '', selectedStatus[0] ?? '', selectedDept, selectedYear],
    queryFn: () => api.get(`/api/projects?${params.toString()}`),
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const rawProjects = data?.projects ?? [];
  const projects = applyClientFilters(rawProjects, selectedTech, selectedStatus);

  const { data: savedData } = useQuery<{ projects: { project_id: number }[] }>({
    queryKey: ['saved'],
    queryFn: () => api.get('/api/users/saved'),
    enabled: isAuthenticated,
  });
  const savedIds = new Set((savedData?.projects ?? []).map((s) => s.project_id));

  const bookmarkMutation = useMutation({
    mutationFn: ({ id, isSaved }: { id: number; isSaved: boolean }) =>
      isSaved ? api.delete(`/api/users/saved/${id}`) : api.post(`/api/users/saved/${id}`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['saved'] }); },
  });

  const hasFilters = selectedTech.length > 0 || selectedStatus.length > 0 || selectedDept !== '' || selectedYear !== '';
  const clearFilters = () => { setSelectedTech([]); setSelectedStatus([]); setSelectedDept(''); setSelectedYear(''); };

  const toggleTech = (t: string) => setSelectedTech((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);
  const toggleStatus = (s: string) => setSelectedStatus((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);

  if (!isAuthenticated) return null;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar filters — desktop */}
        <aside className="hidden md:block w-64 flex-shrink-0">
          <div className="glass rounded-xl p-4 sticky top-4">
            <h2 className="text-sm font-bold text-cyan-400 mb-4 uppercase tracking-wider">Filters</h2>

            {/* Tech stack */}
            <div className="border-b border-slate-700/40 pb-3 mb-3">
              <p className="text-xs font-semibold text-cyan-400 mb-2">Tech Stack</p>
              <div className="space-y-1">
                {TECH_OPTIONS.length === 0 ? (
                  <p className="text-xs text-gray-500">Loading…</p>
                ) : (
                  TECH_OPTIONS.map((t) => (
                    <label key={t} className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer hover:text-white transition">
                      <input type="checkbox" checked={selectedTech.includes(t)} onChange={() => toggleTech(t)} className="accent-cyan-500" />
                      {t}
                    </label>
                  ))
                )}
              </div>
            </div>

            {/* Status */}
            <div className="border-b border-slate-700/40 pb-3 mb-3">
              <p className="text-xs font-semibold text-emerald-400 mb-2">Status</p>
              <div className="space-y-1">
                {STATUS_OPTIONS.map((s) => (
                  <label key={s} className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer hover:text-white transition">
                    <input type="checkbox" checked={selectedStatus.includes(s)} onChange={() => toggleStatus(s)} className="accent-emerald-500" />
                    {statusLabel(s)}
                  </label>
                ))}
              </div>
            </div>

            {/* Department */}
            <div className="border-b border-slate-700/40 pb-3 mb-3">
              <p className="text-xs font-semibold text-blue-400 mb-2">Department</p>
              <div className="space-y-1">
                <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer hover:text-white transition">
                  <input type="radio" name="dept" checked={selectedDept === ''} onChange={() => setSelectedDept('')} className="accent-blue-500" /> All
                </label>
                {DEPARTMENT_VALUES.map((d) => (
                  <label key={d} className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer hover:text-white transition">
                    <input type="radio" name="dept" checked={selectedDept === d} onChange={() => setSelectedDept(d)} className="accent-blue-500" /> {d}
                  </label>
                ))}
              </div>
            </div>

            {/* Grad Year */}
            <div>
              <p className="text-xs font-semibold text-purple-400 mb-2">Grad Year</p>
              <div className="space-y-1">
                <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer hover:text-white transition">
                  <input type="radio" name="year" checked={selectedYear === ''} onChange={() => setSelectedYear('')} className="accent-purple-500" /> All
                </label>
                {GRAD_YEAR_OPTIONS.map((y) => (
                  <label key={y} className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer hover:text-white transition">
                    <input type="radio" name="year" checked={selectedYear === String(y)} onChange={() => setSelectedYear(String(y))} className="accent-purple-500" /> {y}
                  </label>
                ))}
              </div>
            </div>

            {hasFilters && (
              <button onClick={clearFilters} className="mt-4 w-full py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-medium transition">
                Clear All Filters
              </button>
            )}
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Search bar */}
          <div className="relative mb-4">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-800/60 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
              aria-label="Search projects"
            />
          </div>

          {/* Mobile filter toggle */}
          <button
            className="md:hidden mb-4 flex items-center gap-2 px-4 py-2 glass rounded-lg text-sm text-gray-300 hover:text-white transition"
            onClick={() => setFilterOpen((v) => !v)}
            aria-expanded={filterOpen}
            aria-controls="mobile-filters"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            Filters
            {hasFilters && <span className="bg-cyan-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">{selectedTech.length + selectedStatus.length + (selectedDept ? 1 : 0) + (selectedYear ? 1 : 0)}</span>}
          </button>

          {/* Mobile filter drawer */}
          {filterOpen && (
            <div id="mobile-filters" className="md:hidden glass rounded-xl p-4 mb-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-cyan-400">Filters</h3>
                <button onClick={() => setFilterOpen(false)} aria-label="Close filters"><X size={16} className="text-gray-400" /></button>
              </div>
              <p className="text-xs text-gray-500">Tech Stack</p>
              <div className="flex flex-wrap gap-2">
                {TECH_OPTIONS.map((t) => (
                  <button key={t} onClick={() => toggleTech(t)} className={`px-3 py-1 rounded-full text-xs font-medium transition ${selectedTech.includes(t) ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-500/50' : 'bg-slate-800 text-gray-400 border border-slate-700'}`}>
                    {t}
                  </button>
                ))}
              </div>
              {hasFilters && <button onClick={() => { clearFilters(); setFilterOpen(false); }} className="text-xs text-red-400 hover:underline">Clear filters</button>}
            </div>
          )}

          {/* Results */}
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => <div key={i} className="h-40 bg-slate-800 rounded-xl animate-pulse" />)}
            </div>
          ) : fetchError ? (
            <div className="glass rounded-2xl p-8 text-center text-red-400">Failed to load projects. Please try again.</div>
          ) : projects.length === 0 ? (
            <div className="glass rounded-2xl p-12 text-center space-y-4">
              <p className="text-white font-semibold text-lg">{hasFilters ? 'No projects match your filters' : 'The vault is empty'}</p>
              <p className="text-gray-500 text-sm">{hasFilters ? 'Try broadening your search.' : 'Be the first to add your project.'}</p>
              {hasFilters && <button onClick={clearFilters} className="px-5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm transition">Clear Filters</button>}
            </div>
          ) : (
            <div className="grid gap-4" aria-label="Project list">
              {projects.map((p) => {
                const isSaved = savedIds.has(p.id);
                return (
                  <article key={p.id} className="card-lift glass rounded-xl p-5 hover:border-cyan-500/40 transition group">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-bold text-white group-hover:text-cyan-400 transition truncate">{p.title}</h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {p.author_name}
                          {p.college_name ? ` · ${p.college_name}` : ''}
                          {p.author_branch ? ` · ${p.author_branch}` : ''}
                          {p.author_grad_year ? ` · ${p.author_grad_year}` : ''}
                        </p>
                      </div>
                      <button
                        onClick={() => bookmarkMutation.mutate({ id: p.id, isSaved })}
                        aria-label={isSaved ? 'Remove bookmark' : 'Bookmark project'}
                        className={`flex-shrink-0 p-2 rounded-lg transition ${isSaved ? 'text-purple-400 bg-purple-500/10' : 'text-gray-500 hover:text-purple-400 hover:bg-purple-500/10'}`}
                      >
                        {isSaved ? <BookmarkCheck size={18} aria-hidden="true" /> : <Bookmark size={18} aria-hidden="true" />}
                      </button>
                    </div>

                    {p.description && <p className="text-gray-400 text-sm mt-3 leading-relaxed line-clamp-2">{p.description}</p>}

                    {/* Tech stacks */}
                    {p.tech_stacks && p.tech_stacks.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3" aria-label="Tech stacks">
                        {p.tech_stacks.slice(0, 6).map((t) => (
                          <span key={t} className="text-xs bg-slate-700/60 text-gray-300 px-2 py-0.5 rounded-full">{t}</span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 mt-4">
                      {p.status && (
                        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColors[p.status] ?? 'bg-slate-700 text-gray-300'}`}>
                          {statusLabel(p.status)}
                        </span>
                      )}
                      {p.live_link && (
                        <a href={p.live_link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-cyan-400 hover:underline">
                          <ExternalLink size={12} aria-hidden="true" />Live Demo
                        </a>
                      )}
                      {p.doc_url && (
                        <button
                          onClick={async () => {
                            const token = localStorage.getItem('token');
                            const res = await fetch(`${BASE_URL}/api/projects/${p.id}/doc`, {
                              headers: { Authorization: `Bearer ${token}` },
                            });
                            const { url } = (await res.json()) as { url: string };
                            if (url) window.open(url, '_blank');
                          }}
                          className="flex items-center gap-1 text-xs text-blue-400 hover:underline"
                          aria-label="View project document"
                        >
                          📄 View Report
                        </button>
                      )}
                      <Link
                        href={`/project/${p.id}`}
                        className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition ml-auto"
                        aria-label={`View details for ${p.title}`}
                      >
                        <Eye size={12} aria-hidden="true" /> View Details
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
