'use client';
// ================================================================
// ExploreVaultFull — Next.js port of ExploreVault
// ================================================================

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search, Bookmark, BookmarkCheck, ExternalLink, SlidersHorizontal, X, ChevronDown,
} from 'lucide-react';
import { api, getValidToken, BASE_URL } from '@/lib/api';
import { DEPARTMENT_VALUES } from '@/lib/departments';
import { useAuthStore } from '@/store/useAuthStore';
import type { Project } from '@/types';

// Popular tech stacks to show in the filter — full dynamic list removed per requirements
const POPULAR_TECHS = [
  'React', 'Next.js', 'Node.js', 'Python', 'Django', 'Flask',
  'MongoDB', 'PostgreSQL', 'MySQL', 'Flutter', 'Java', 'C++',
  'TypeScript', 'Express', 'Firebase', 'TensorFlow',
];

const STATUS_OPTIONS = ['Handover Ready', 'Need Maintainers', 'Active FYP'];
const CURRENT_YEAR = new Date().getFullYear();
const GRAD_YEAR_OPTIONS = Array.from({ length: 4 }, (_, i) => CURRENT_YEAR + 1 + i);

const statusColors: Record<string, string> = {
  'Handover Ready':   'bg-emerald-500/20 text-emerald-300',
  'Need Maintainers': 'bg-yellow-500/20 text-yellow-300',
  'Active FYP':       'bg-blue-500/20 text-blue-300',
  'Active':           'bg-blue-500/20 text-blue-300',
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
  const { isAuthenticated } = useAuthStore();

  const [search, setSearch] = useState('');
  const [selectedTech, setSelectedTech] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [techExpanded, setTechExpanded] = useState(false);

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

  // ── Visible techs in sidebar — show first 8, rest behind "Show more" ─────────
  const visibleTechs = techExpanded ? POPULAR_TECHS : POPULAR_TECHS.slice(0, 8);

  // ── Filter count badge ────────────────────────────────────────────────────────
  const filterCount = selectedTech.length + selectedStatus.length + (selectedDept ? 1 : 0) + (selectedYear ? 1 : 0);

  return (
    <div className="max-w-6xl mx-auto px-0 sm:px-0">
      <div className="flex flex-col lg:flex-row gap-4 lg:gap-6">

        {/* ── Sidebar filters — desktop lg+ ──────────────────────────────────── */}
        <aside className="hidden lg:block w-56 xl:w-64 flex-shrink-0">
          <div className="glass rounded-xl p-4 sticky top-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">Filters</h2>
              {hasFilters && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-gray-500 hover:text-red-400 transition py-1 px-2 rounded"
                  aria-label="Clear all filters"
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Tech Stack */}
            <div className="border-b border-slate-700/40 pb-3 mb-3">
              <p className="text-xs font-semibold text-cyan-400 mb-2">Popular Tech Stacks</p>
              <div className="space-y-0.5">
                {visibleTechs.map((t) => (
                  <label
                    key={t}
                    className="flex items-center gap-2.5 text-sm text-gray-300 cursor-pointer hover:text-white transition rounded-lg px-1 py-1.5 hover:bg-slate-800/50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedTech.includes(t)}
                      onChange={() => toggleTech(t)}
                      className="accent-cyan-500 w-3.5 h-3.5 flex-shrink-0"
                    />
                    <span className="truncate">{t}</span>
                  </label>
                ))}
              </div>
              <button
                onClick={() => setTechExpanded((v) => !v)}
                className="mt-2 flex items-center gap-1 text-xs text-gray-500 hover:text-cyan-400 transition py-1"
              >
                <ChevronDown size={12} className={`transition-transform ${techExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                {techExpanded ? 'Show less' : `+${POPULAR_TECHS.length - 8} more`}
              </button>
            </div>

            {/* Status */}
            <div className="border-b border-slate-700/40 pb-3 mb-3">
              <p className="text-xs font-semibold text-emerald-400 mb-2">Status</p>
              <div className="space-y-0.5">
                {STATUS_OPTIONS.map((s) => (
                  <label
                    key={s}
                    className="flex items-center gap-2.5 text-sm text-gray-300 cursor-pointer hover:text-white transition rounded-lg px-1 py-1.5 hover:bg-slate-800/50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedStatus.includes(s)}
                      onChange={() => toggleStatus(s)}
                      className="accent-emerald-500 w-3.5 h-3.5 flex-shrink-0"
                    />
                    {statusLabel(s)}
                  </label>
                ))}
              </div>
            </div>

            {/* Department */}
            <div className="border-b border-slate-700/40 pb-3 mb-3">
              <p className="text-xs font-semibold text-blue-400 mb-2">Department</p>
              <div className="space-y-0.5">
                <label className="flex items-center gap-2.5 text-sm text-gray-300 cursor-pointer hover:text-white transition rounded-lg px-1 py-1.5 hover:bg-slate-800/50">
                  <input type="radio" name="dept" checked={selectedDept === ''} onChange={() => setSelectedDept('')} className="accent-blue-500 w-3.5 h-3.5 flex-shrink-0" />
                  All
                </label>
                {DEPARTMENT_VALUES.map((d) => (
                  <label key={d} className="flex items-center gap-2.5 text-sm text-gray-300 cursor-pointer hover:text-white transition rounded-lg px-1 py-1.5 hover:bg-slate-800/50">
                    <input type="radio" name="dept" checked={selectedDept === d} onChange={() => setSelectedDept(d)} className="accent-blue-500 w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">{d}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Grad Year */}
            <div>
              <p className="text-xs font-semibold text-purple-400 mb-2">Grad Year</p>
              <div className="space-y-0.5">
                <label className="flex items-center gap-2.5 text-sm text-gray-300 cursor-pointer hover:text-white transition rounded-lg px-1 py-1.5 hover:bg-slate-800/50">
                  <input type="radio" name="year" checked={selectedYear === ''} onChange={() => setSelectedYear('')} className="accent-purple-500 w-3.5 h-3.5 flex-shrink-0" />
                  All
                </label>
                {GRAD_YEAR_OPTIONS.map((y) => (
                  <label key={y} className="flex items-center gap-2.5 text-sm text-gray-300 cursor-pointer hover:text-white transition rounded-lg px-1 py-1.5 hover:bg-slate-800/50">
                    <input type="radio" name="year" checked={selectedYear === String(y)} onChange={() => setSelectedYear(String(y))} className="accent-purple-500 w-3.5 h-3.5 flex-shrink-0" />
                    {y}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* ── Main content ───────────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0">

          {/* Search + mobile filter row */}
          <div className="flex gap-2 mb-4">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                placeholder="Search projects…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-800/60 border border-slate-700 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
                aria-label="Search projects"
              />
            </div>

            {/* Mobile filter button — hidden on lg */}
            <button
              className="lg:hidden inline-flex items-center gap-2 px-4 py-3 glass rounded-xl text-sm text-gray-300 hover:text-white transition relative flex-shrink-0 min-w-[88px] justify-center"
              onClick={() => setFilterOpen((v) => !v)}
              aria-expanded={filterOpen}
              aria-controls="mobile-filters"
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              Filters
              {filterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-cyan-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center leading-none">
                  {filterCount}
                </span>
              )}
            </button>
          </div>

          {/* Active filter chips */}
          {hasFilters && (
            <div className="flex flex-wrap gap-2 mb-4" aria-label="Active filters">
              {selectedTech.map((t) => (
                <button
                  key={t}
                  onClick={() => toggleTech(t)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-medium border border-cyan-500/30 hover:bg-cyan-500/30 transition"
                  aria-label={`Remove ${t} filter`}
                >
                  {t} <X size={11} aria-hidden="true" />
                </button>
              ))}
              {selectedStatus.map((s) => (
                <button
                  key={s}
                  onClick={() => toggleStatus(s)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-medium border border-emerald-500/30 hover:bg-emerald-500/30 transition"
                  aria-label={`Remove ${statusLabel(s)} filter`}
                >
                  {statusLabel(s)} <X size={11} aria-hidden="true" />
                </button>
              ))}
              {selectedDept && (
                <button
                  onClick={() => setSelectedDept('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-500/20 text-blue-300 text-xs font-medium border border-blue-500/30 hover:bg-blue-500/30 transition"
                  aria-label={`Remove ${selectedDept} department filter`}
                >
                  {selectedDept} <X size={11} aria-hidden="true" />
                </button>
              )}
              {selectedYear && (
                <button
                  onClick={() => setSelectedYear('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-500/20 text-purple-300 text-xs font-medium border border-purple-500/30 hover:bg-purple-500/30 transition"
                  aria-label={`Remove ${selectedYear} year filter`}
                >
                  {selectedYear} <X size={11} aria-hidden="true" />
                </button>
              )}
              <button
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-700 text-gray-400 text-xs hover:text-red-400 hover:bg-slate-600 transition"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Mobile filter drawer */}
          {filterOpen && (
            <div
              id="mobile-filters"
              className="lg:hidden glass rounded-xl p-4 mb-4 space-y-4"
              role="region"
              aria-label="Filters panel"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-cyan-400">Filters</h3>
                <button
                  onClick={() => setFilterOpen(false)}
                  className="p-2 rounded-lg hover:bg-slate-700 transition"
                  aria-label="Close filters"
                >
                  <X size={16} className="text-gray-400" />
                </button>
              </div>

              {/* Tech — chips */}
              <div>
                <p className="text-xs font-semibold text-cyan-400 mb-2">Popular Tech Stacks</p>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_TECHS.map((t) => (
                    <button
                      key={t}
                      onClick={() => toggleTech(t)}
                      className={`px-3 py-2 rounded-full text-xs font-medium transition min-w-[52px] ${
                        selectedTech.includes(t)
                          ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-500/50'
                          : 'bg-slate-800 text-gray-400 border border-slate-700 hover:border-slate-500 hover:text-gray-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Status — chips */}
              <div>
                <p className="text-xs font-semibold text-emerald-400 mb-2">Status</p>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => toggleStatus(s)}
                      className={`px-3 py-2 rounded-full text-xs font-medium transition ${
                        selectedStatus.includes(s)
                          ? 'bg-emerald-500/30 text-emerald-300 border border-emerald-500/50'
                          : 'bg-slate-800 text-gray-400 border border-slate-700 hover:border-slate-500 hover:text-gray-300'
                      }`}
                    >
                      {statusLabel(s)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dept + Year selects */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-blue-400 block mb-1.5">Department</label>
                  <select
                    value={selectedDept}
                    onChange={(e) => setSelectedDept(e.target.value)}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                  >
                    <option value="">All</option>
                    {DEPARTMENT_VALUES.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-purple-400 block mb-1.5">Grad Year</label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                  >
                    <option value="">All</option>
                    {GRAD_YEAR_OPTIONS.map((y) => <option key={y} value={String(y)}>{y}</option>)}
                  </select>
                </div>
              </div>

              {hasFilters && (
                <button
                  onClick={() => { clearFilters(); setFilterOpen(false); }}
                  className="w-full py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium transition"
                >
                  Clear All Filters
                </button>
              )}
            </div>
          )}

          {/* Results */}
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-44 bg-slate-800/60 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : fetchError ? (
            <div className="glass rounded-2xl p-8 text-center text-red-400">
              Failed to load projects. Please try again.
            </div>
          ) : projects.length === 0 ? (
            <div className="glass rounded-2xl p-12 text-center space-y-4">
              <p className="text-white font-semibold text-lg">
                {hasFilters ? 'No projects match your filters' : 'The vault is empty'}
              </p>
              <p className="text-gray-500 text-sm">
                {hasFilters ? 'Try broadening your search.' : 'Be the first to add your project.'}
              </p>
              {hasFilters && (
                <button
                  onClick={clearFilters}
                  className="px-5 py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm transition"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3" aria-label="Project list">
              {projects.map((p) => {
                const isSaved = savedIds.has(p.id);
                return (
                  // ── Entire card is a click target (Fitt's Law) ──────────────
                  <article
                    key={p.id}
                    className="glass rounded-xl hover:border-cyan-500/40 transition-all group cursor-pointer relative"
                    onClick={() => router.push(`/project/${p.id}`)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push(`/project/${p.id}`); } }}
                    aria-label={`View project: ${p.title}`}
                  >
                    <div className="p-4 sm:p-5">
                      {/* Header row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-cyan-400 transition truncate leading-snug">
                            {p.title}
                          </h3>
                          <p className="text-xs text-gray-500 mt-0.5 truncate">
                            {p.author_name}
                            {p.college_name ? ` · ${p.college_name}` : ''}
                            {p.author_branch ? ` · ${p.author_branch}` : ''}
                            {p.author_grad_year ? ` · ${p.author_grad_year}` : ''}
                          </p>
                        </div>

                        {/* Bookmark — isolated click target so card click doesn't fire */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            bookmarkMutation.mutate({ id: p.id, isSaved });
                          }}
                          aria-label={isSaved ? 'Remove bookmark' : 'Bookmark project'}
                          className={`flex-shrink-0 p-2.5 rounded-xl transition ${
                            isSaved
                              ? 'text-purple-400 bg-purple-500/10 hover:bg-purple-500/20'
                              : 'text-gray-500 hover:text-purple-400 hover:bg-purple-500/10'
                          }`}
                        >
                          {isSaved
                            ? <BookmarkCheck size={18} aria-hidden="true" />
                            : <Bookmark size={18} aria-hidden="true" />}
                        </button>
                      </div>

                      {/* Description */}
                      {p.description && (
                        <p className="text-gray-400 text-sm mt-2.5 leading-relaxed line-clamp-2">
                          {p.description}
                        </p>
                      )}

                      {/* Tech stacks */}
                      {p.tech_stacks && p.tech_stacks.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-3" aria-label="Tech stacks">
                          {p.tech_stacks.slice(0, 5).map((t) => (
                            <span key={t} className="text-xs bg-slate-700/60 text-gray-300 px-2.5 py-0.5 rounded-full">
                              {t}
                            </span>
                          ))}
                          {p.tech_stacks.length > 5 && (
                            <span className="text-xs bg-slate-700/40 text-gray-500 px-2.5 py-0.5 rounded-full">
                              +{p.tech_stacks.length - 5}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Footer row — status + links */}
                      <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-700/30">
                        {p.status && (
                          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColors[p.status] ?? 'bg-slate-700 text-gray-300'}`}>
                            {statusLabel(p.status)}
                          </span>
                        )}

                        {/* Live demo — stop propagation so card click doesn't fire */}
                        {p.live_link && (
                          <a
                            href={p.live_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:underline py-1"
                          >
                            <ExternalLink size={11} aria-hidden="true" /> Live Demo
                          </a>
                        )}

                        {/* View report — stop propagation */}
                        {p.doc_url && (
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              const token = localStorage.getItem('token');
                              const res = await fetch(`${BASE_URL}/api/projects/${p.id}/doc`, {
                                headers: { Authorization: `Bearer ${token}` },
                              });
                              const { url } = (await res.json()) as { url: string };
                              if (url) window.open(url, '_blank');
                            }}
                            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline py-1"
                            aria-label="View project document"
                          >
                            📄 View Report
                          </button>
                        )}
                      </div>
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
