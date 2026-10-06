import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bookmark, BookmarkCheck, ExternalLink, SlidersHorizontal, X, ChevronDown, ChevronUp, type LucideIcon } from 'lucide-react';
import { api } from '../utils/api';
import BASE_URL from '../utils/api';

const TECH_OPTIONS = ['React', 'Python', 'Node.js', 'MongoDB', 'PostgreSQL', 'Django', 'Flutter', 'Java', 'C++'];
const STATUS_OPTIONS = ['Handover Ready', 'Need Maintainers', 'Active FYP'];
const DEPARTMENT_OPTIONS = ['CSE', 'IT', 'AI/ML', 'ECE', 'MCA', 'MBA', 'Other'];
const CURRENT_YEAR = new Date().getFullYear();
const GRAD_YEAR_OPTIONS = Array.from({ length: 4 }, (_, i) => CURRENT_YEAR + 1 + i);

interface Project {
  id: number;
  title: string;
  description: string;
  author_name: string;
  college_name?: string;
  author_branch?: string;
  tech_stacks?: string[];
  status?: string;
  live_link?: string;
  doc_url?: string;
  is_hq_post?: boolean;
  is_problem_stmt?: boolean;
  skills_required?: string;
  roles_needed?: string;
  stipend_amount?: string;
  duration?: string;
  is_group_project?: boolean;
}

const statusColors: Record<string, string> = {
  'Handover Ready': 'bg-emerald-500/20 text-emerald-300',
  'Need Maintainers': 'bg-yellow-500/20 text-yellow-300',
  'Active FYP': 'bg-blue-500/20 text-blue-300',
  'Active': 'bg-blue-500/20 text-blue-300',
};

// ── Collapsible section wrapper ───────────────────────────────────────────────
interface FilterSectionProps {
  title: string;
  color: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const FilterSection = ({ title, color, expanded, onToggle, children }: FilterSectionProps) => (
  <div className="border-b border-slate-700/40 pb-3 mb-3 last:border-0 last:mb-0">
    <button
      onClick={onToggle}
      className={`flex items-center justify-between w-full text-sm font-semibold ${color} mb-2`}
    >
      <span>{title}</span>
      {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
    </button>
    {expanded && children}
  </div>
);

// ── Empty state for no results ────────────────────────────────────────────────
interface EmptyVaultStateProps {
  hasFilters: boolean;
  onClear: () => void;
  collegeName: string;
}

const EmptyVaultState = ({ hasFilters, onClear, collegeName }: EmptyVaultStateProps) => {
  const headline = hasFilters
    ? 'No projects match your filters'
    : collegeName
      ? `No projects from ${collegeName} yet`
      : 'The vault is empty — be the first!';

  const subtext = hasFilters
    ? 'Try broadening your search or removing some filters.'
    : collegeName
      ? `Be the first student from ${collegeName} to preserve a project! Your work can inspire future students from your college.`
      : "No one has preserved a project yet. Don't let great work disappear — add yours and inspire the next generation.";

  return (
    <div className="glass rounded-2xl p-12 text-center flex flex-col items-center gap-4">
      <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="opacity-30">
        <rect x="10" y="20" width="60" height="44" rx="6" stroke="#22d3ee" strokeWidth="2.5" strokeDasharray="6 3"/>
        <path d="M25 38h30M25 46h20" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round"/>
        <circle cx="40" cy="14" r="6" stroke="#22d3ee" strokeWidth="2.5"/>
        <path d="M40 20v8" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round"/>
      </svg>

      <div>
        <p className="text-white font-semibold text-lg">{headline}</p>
        <p className="text-gray-500 text-sm mt-1 max-w-sm mx-auto">{subtext}</p>
      </div>

      {hasFilters ? (
        <button onClick={onClear}
          className="px-5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm transition">
          Clear Filters
        </button>
      ) : (
        <a href="/add-to-vault"
          className="px-5 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-semibold hover:opacity-90 transition">
          Add to Vault →
        </a>
      )}
    </div>
  );
};

const ExploreVault = () => {
  const navigate = useNavigate();

  const { userCollege, isSuperAdmin } = ((): { userCollege: string; isSuperAdmin: boolean } => {
    try {
      const u = JSON.parse(localStorage.getItem('user') ?? 'null') as { college_name?: string; collegeName?: string; role?: string } | null;
      return {
        userCollege: u?.college_name ?? u?.collegeName ?? '',
        isSuperAdmin: u?.role === 'superadmin',
      };
    } catch { return { userCollege: '', isSuperAdmin: false }; }
  })();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedTech, setSelectedTech] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedCollege, setSelectedCollege] = useState('');
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set());

  // Superadmin: fetch distinct colleges for the college filter
  const [collegeOptions, setCollegeOptions] = useState<string[]>([]);
  const [collegeExpanded, setCollegeExpanded] = useState(true);

  useEffect(() => {
    if (!isSuperAdmin) return;
    api.get<{ colleges?: { college_name: string }[] }>('/api/admin/colleges')
      .then(d => {
        const names = (d.colleges ?? [])
          .map(c => c.college_name)
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b));
        setCollegeOptions(names);
      })
      .catch(() => {/* non-fatal */});
  }, [isSuperAdmin]);

  // Mobile filter drawer state
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Section expand state for mobile drawer
  const [techExpanded, setTechExpanded] = useState(true);
  const [statusExpanded, setStatusExpanded] = useState(true);
  const [deptExpanded, setDeptExpanded] = useState(true);
  const [yearExpanded, setYearExpanded] = useState(false);

  const activeFilterCount =
    selectedTech.length + selectedStatus.length + (selectedDept ? 1 : 0) + (selectedYear ? 1 : 0) + (selectedCollege ? 1 : 0);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (selectedStatus.length === 1) params.set('status', selectedStatus[0]);
      if (selectedTech.length === 1) params.set('tech', selectedTech[0]);
      if (selectedDept) params.set('department', selectedDept);
      if (selectedYear) params.set('gradYear', selectedYear);
      if (selectedCollege) params.set('college', selectedCollege);
      const data = await api.get<{ error?: string; projects?: Project[] }>(`/api/projects?${params.toString()}`);
      if (data.error) throw new Error(data.error);

      // Multi-tech + multi-status client-side filter
      let results = data.projects ?? [];
      if (selectedTech.length > 1) {
        results = results.filter((p) =>
          selectedTech.every((t) =>
            p.tech_stacks && p.tech_stacks.some((ts) => ts && ts.toLowerCase() === t.toLowerCase())
          )
        );
      }
      if (selectedStatus.length > 1) {
        results = results.filter((p) => p.status !== undefined && selectedStatus.includes(p.status));
      }
      setProjects(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, [search, selectedTech, selectedStatus, selectedDept, selectedYear, selectedCollege]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Close filter drawer on outside click
  useEffect(() => {
    if (!filterOpen) return;
    const handler = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [filterOpen]);

  const toggleTech = (t: string) => setSelectedTech((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);
  const toggleStatus = (s: string) => setSelectedStatus((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);

  const clearAll = () => {
    setSelectedTech([]);
    setSelectedStatus([]);
    setSelectedDept('');
    setSelectedYear('');
    setSelectedCollege('');
  };

  const toggleSave = async (projectId: number) => {
    const isSaved = savedIds.has(projectId);
    setSavedIds((prev) => {
      const next = new Set(prev);
      isSaved ? next.delete(projectId) : next.add(projectId);
      return next;
    });
    try {
      if (isSaved) {
        await api.delete(`/api/users/saved/${projectId}`);
      } else {
        await api.post(`/api/users/saved/${projectId}`, {});
      }
    } catch {
      setSavedIds((prev) => {
        const next = new Set(prev);
        isSaved ? next.add(projectId) : next.delete(projectId);
        return next;
      });
    }
  };

  // ── Filter panel content (shared between sidebar and mobile drawer) ──────────
  const FilterPanel = () => (
    <div className="space-y-1">
      {/* Header row */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-sm uppercase tracking-wider text-gray-300">Filter By</h3>
        {activeFilterCount > 0 && (
          <button onClick={clearAll} className="text-xs text-red-400 hover:underline">
            Clear all ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Tech Stack */}
      <FilterSection
        title="Tech Stack" color="text-cyan-400"
        expanded={techExpanded} onToggle={() => setTechExpanded((v) => !v)}
      >
        <div className="space-y-1.5">
          {TECH_OPTIONS.map((t) => (
            <label key={t} className="flex items-center space-x-2 cursor-pointer text-sm text-gray-300 hover:text-white transition">
              <input type="checkbox" checked={selectedTech.includes(t)} onChange={() => toggleTech(t)} className="accent-cyan-400 w-3.5 h-3.5" />
              <span>{t}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      {/* Status */}
      <FilterSection
        title="Project Status" color="text-purple-400"
        expanded={statusExpanded} onToggle={() => setStatusExpanded((v) => !v)}
      >
        <div className="space-y-1.5">
          {STATUS_OPTIONS.map((s) => (
            <label key={s} className="flex items-center space-x-2 cursor-pointer text-sm text-gray-300 hover:text-white transition">
              <input type="checkbox" checked={selectedStatus.includes(s)} onChange={() => toggleStatus(s)} className="accent-purple-400 w-3.5 h-3.5" />
              <span>{s}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      {/* Department */}
      <FilterSection
        title="Department" color="text-blue-400"
        expanded={deptExpanded} onToggle={() => setDeptExpanded((v) => !v)}
      >
        <div className="space-y-1.5">
          <label className="flex items-center space-x-2 cursor-pointer text-sm text-gray-300 hover:text-white transition">
            <input type="radio" name="dept" checked={selectedDept === ''} onChange={() => setSelectedDept('')} className="accent-blue-400 w-3.5 h-3.5" />
            <span>All Departments</span>
          </label>
          {DEPARTMENT_OPTIONS.map((d) => (
            <label key={d} className="flex items-center space-x-2 cursor-pointer text-sm text-gray-300 hover:text-white transition">
              <input type="radio" name="dept" checked={selectedDept === d} onChange={() => setSelectedDept(d)} className="accent-blue-400 w-3.5 h-3.5" />
              <span>{d}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      {/* Graduation Year */}
      <FilterSection
        title="Graduation Year" color="text-emerald-400"
        expanded={yearExpanded} onToggle={() => setYearExpanded((v) => !v)}
      >
        <div className="space-y-1.5">
          <label className="flex items-center space-x-2 cursor-pointer text-sm text-gray-300 hover:text-white transition">
            <input type="radio" name="year" checked={selectedYear === ''} onChange={() => setSelectedYear('')} className="accent-emerald-400 w-3.5 h-3.5" />
            <span>All Years</span>
          </label>
          {GRAD_YEAR_OPTIONS.map((y) => (
            <label key={y} className="flex items-center space-x-2 cursor-pointer text-sm text-gray-300 hover:text-white transition">
              <input type="radio" name="year" checked={selectedYear === String(y)} onChange={() => setSelectedYear(String(y))} className="accent-emerald-400 w-3.5 h-3.5" />
              <span>{y}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      {/* College — superadmin only */}
      {isSuperAdmin && collegeOptions.length > 0 && (
        <FilterSection
          title="College / Institution" color="text-rose-400"
          expanded={collegeExpanded} onToggle={() => setCollegeExpanded((v) => !v)}
        >
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            <label className="flex items-center space-x-2 cursor-pointer text-sm text-gray-300 hover:text-white transition">
              <input type="radio" name="college" checked={selectedCollege === ''} onChange={() => setSelectedCollege('')} className="accent-rose-400 w-3.5 h-3.5" />
              <span>All Colleges</span>
            </label>
            {collegeOptions.map((c) => (
              <label key={c} className="flex items-center space-x-2 cursor-pointer text-sm text-gray-300 hover:text-white transition">
                <input type="radio" name="college" checked={selectedCollege === c} onChange={() => setSelectedCollege(c)} className="accent-rose-400 w-3.5 h-3.5" />
                <span className="truncate" title={c}>{c}</span>
              </label>
            ))}
          </div>
        </FilterSection>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-3xl md:text-4xl font-bold">Explore Campus Projects</h1>
        <p className="text-gray-400 mt-2 text-sm">Discover codebases, tech stacks and find projects ready to hand over</p>
      </div>

      {/* Search bar + mobile filter button row */}
      <div className="flex gap-3 items-center max-w-3xl mx-auto">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Search by title, description or keyword..."
            className="w-full bg-slate-800/50 border border-slate-700 rounded-full py-3.5 pl-11 pr-5 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={17} />
        </div>

        <button
          onClick={() => setFilterOpen((v) => !v)}
          className={`md:hidden flex items-center gap-2 px-4 py-3 rounded-full border text-sm font-medium transition ${
            activeFilterCount > 0
              ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
              : 'bg-slate-800/50 border-slate-700 text-gray-300 hover:border-slate-600'
          }`}
        >
          <SlidersHorizontal size={15} />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="bg-cyan-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Active filter chips (mobile) */}
      {activeFilterCount > 0 && (
        <div className="md:hidden flex flex-wrap gap-2 px-1">
          {selectedTech.map((t) => (
            <span key={t} onClick={() => toggleTech(t)}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs cursor-pointer hover:bg-cyan-500/25">
              {t} <X size={10} />
            </span>
          ))}
          {selectedStatus.map((s) => (
            <span key={s} onClick={() => toggleStatus(s)}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs cursor-pointer hover:bg-purple-500/25">
              {s} <X size={10} />
            </span>
          ))}
          {selectedDept && (
            <span onClick={() => setSelectedDept('')}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300 text-xs cursor-pointer hover:bg-blue-500/25">
              {selectedDept} <X size={10} />
            </span>
          )}
          {selectedYear && (
            <span onClick={() => setSelectedYear('')}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs cursor-pointer hover:bg-emerald-500/25">
              {selectedYear} <X size={10} />
            </span>
          )}
          {selectedCollege && (
            <span onClick={() => setSelectedCollege('')}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs cursor-pointer hover:bg-rose-500/25">
              {selectedCollege} <X size={10} />
            </span>
          )}
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-6">
        {/* Desktop Sidebar */}
        <aside className="hidden md:block w-64 glass p-5 rounded-xl h-fit flex-shrink-0 sticky top-24">
          <FilterPanel />
        </aside>

        {/* Mobile Filter Drawer */}
        {filterOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex items-end" onClick={() => setFilterOpen(false)}>
            <div
              ref={filterRef}
              className="w-full bg-slate-900 border-t border-slate-700 rounded-t-2xl p-5 pb-8 max-h-[80vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-base">Filter Projects</h3>
                <button onClick={() => setFilterOpen(false)} className="text-gray-400 hover:text-white transition">
                  <X size={20} />
                </button>
              </div>
              <FilterPanel />
              <button
                onClick={() => setFilterOpen(false)}
                className="mt-5 w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold text-sm"
              >
                Show Results {projects.length > 0 ? `(${projects.length})` : ''}
              </button>
            </div>
          </div>
        )}

        {/* Project Grid */}
        <div className="flex-1">
          {loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="glass p-6 rounded-xl animate-pulse">
                  <div className="h-5 bg-slate-700 rounded w-3/4 mb-3"></div>
                  <div className="h-3 bg-slate-700/60 rounded w-1/2 mb-4"></div>
                  <div className="h-12 bg-slate-700/40 rounded mb-4"></div>
                  <div className="flex gap-2">
                    <div className="h-6 w-16 bg-slate-700 rounded"></div>
                    <div className="h-6 w-16 bg-slate-700 rounded"></div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="glass rounded-xl p-8 text-center text-red-400">{error}</div>
          )}

          {!loading && !error && projects.length === 0 && (
            <EmptyVaultState
              hasFilters={activeFilterCount > 0 || !!search}
              onClear={clearAll}
              collegeName={userCollege}
            />
          )}

          {!loading && !error && projects.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {projects.map((p) => (
                <div
                  key={p.id}
                  onClick={() => navigate(`/project/${p.id}`)}
                  className={`glass p-6 rounded-xl hover:border-cyan-500/50 transition group relative flex flex-col cursor-pointer ${p.is_hq_post ? 'border-cyan-500/20 bg-cyan-500/3' : ''}`}
                >
                  {/* Badges row — HQ + Group Project */}
                  {(p.is_hq_post || p.is_group_project) && (
                    <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                      {p.is_hq_post && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gradient-to-r from-cyan-500/25 to-blue-500/25 text-cyan-300 border border-cyan-500/30">
                          ✦ CodexCampusHQ
                        </span>
                      )}
                      {p.is_hq_post && p.is_problem_stmt && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-yellow-500/15 text-yellow-300 border border-yellow-500/20">
                          Open to Contributors
                        </span>
                      )}
                      {p.is_group_project && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25">
                          👥 Group Project
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="text-base font-bold group-hover:text-cyan-300 transition leading-tight pr-8">{p.title}</h3>
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleSave(p.id); }}
                      className="absolute top-4 right-4 text-gray-500 hover:text-cyan-400 transition"
                      title={savedIds.has(p.id) ? 'Unsave' : 'Save project'}
                    >
                      {savedIds.has(p.id) ? <BookmarkCheck size={18} className="text-cyan-400" /> : <Bookmark size={18} />}
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mb-3">
                    by {p.is_hq_post ? 'CodexCampusHQ' : p.author_name}
                    {!p.is_hq_post && p.college_name ? ` · ${p.college_name}` : ''}
                    {!p.is_hq_post && p.author_branch ? ` · ${p.author_branch}` : ''}
                  </p>
                  <p className="text-gray-300 text-sm line-clamp-3 flex-1">{p.description}</p>
                  {/* HQ Problem Statement details */}
                  {p.is_hq_post && p.is_problem_stmt && (
                    <div className="mt-3 space-y-1 text-xs">
                      {p.skills_required && (
                        <p className="text-gray-400"><span className="text-gray-500">Skills:</span> {p.skills_required}</p>
                      )}
                      {p.roles_needed && (
                        <p className="text-gray-400"><span className="text-gray-500">Roles:</span> {p.roles_needed}</p>
                      )}
                      {p.stipend_amount && (
                        <p className="text-emerald-400 font-medium"><span className="text-gray-500">Stipend:</span> {p.stipend_amount}</p>
                      )}
                      {p.duration && (
                        <p className="text-gray-400"><span className="text-gray-500">Duration:</span> {p.duration}</p>
                      )}
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2 items-center">
                    {p.tech_stacks && p.tech_stacks.filter(Boolean).slice(0, 4).map((t) => (
                      <span key={t} className="bg-slate-700 px-2 py-1 rounded text-xs">{t}</span>
                    ))}
                    {p.status && (
                      <span className={`ml-auto text-xs px-2 py-1 rounded-full font-medium ${statusColors[p.status] ?? 'bg-slate-600/30 text-gray-300'}`}>
                        {p.status}
                      </span>
                    )}
                  </div>
                  {p.live_link && (
                    <a
                      href={p.live_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 flex items-center space-x-1 text-xs text-cyan-400 hover:underline"
                    >
                      <ExternalLink size={12} /><span>View Project</span>
                    </a>
                  )}
                  {p.doc_url && (
                    <a
                      href="#"
                      className="mt-1 flex items-center space-x-1 text-xs text-blue-400 hover:underline"
                      onClick={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const token = localStorage.getItem('token');
                        const res = await fetch(`${BASE_URL}/api/projects/${p.id}/doc`, {
                          headers: { Authorization: `Bearer ${token}` },
                        });
                        const { url } = await res.json() as { url?: string };
                        if (url) window.open(url, '_blank');
                      }}
                    >
                      <span>📄</span><span>View Report</span>
                    </a>
                  )}
                  <p className="mt-3 text-xs text-gray-600 group-hover:text-gray-500 transition">
                    Click to view full details →
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExploreVault;
