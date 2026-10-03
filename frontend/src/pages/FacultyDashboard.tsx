import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Filter, X, Download, ExternalLink,
  BarChart3, BookOpen, CheckCircle2, Wrench, GraduationCap,
  ChevronDown, ChevronUp, RefreshCw,
  type LucideIcon,
} from 'lucide-react';
import { api } from '../utils/api';
import BASE_URL from '../utils/api';

const STATUS_OPTIONS = ['Handover Ready', 'Need Maintainers', 'Active FYP'];
const GRAD_YEARS = [2027, 2028, 2029, 2030];

interface StatusColor {
  bar: string;
  badge: string;
}

const statusColors: Record<string, StatusColor> = {
  'Handover Ready':   { bar: 'bg-emerald-500', badge: 'bg-emerald-500/20 text-emerald-300' },
  'Need Maintainers': { bar: 'bg-yellow-500',  badge: 'bg-yellow-500/20  text-yellow-300'  },
  'Active FYP':       { bar: 'bg-blue-500',    badge: 'bg-blue-500/20    text-blue-300'    },
  'Unknown':          { bar: 'bg-slate-500',   badge: 'bg-slate-600/30   text-gray-300'   },
};

interface DeptProject {
  id: number;
  title: string;
  description?: string;
  author_name: string;
  author_email?: string;
  author_branch?: string;
  author_grad_year?: number;
  status?: string;
  tech_stacks?: string[];
  live_link?: string;
  doc_url?: string;
  created_at?: string;
}

interface DeptStats {
  total: number;
  byStatus?: Record<string, number>;
  topTechs?: { name: string; count: number }[];
  byYear?: Record<string, number>;
}

// ── CSV export helper ─────────────────────────────────────────────────────────
const exportCSV = (projects: DeptProject[], college: string, department: string) => {
  const headers = ['Title', 'Author', 'Author Email', 'Branch', 'Grad Year', 'Status', 'Tech Stacks', 'Live Link', 'Submitted On'];
  const rows = projects.map(p => [
    `"${(p.title || '').replace(/"/g, '""')}"`,
    `"${(p.author_name || '').replace(/"/g, '""')}"`,
    `"${(p.author_email || '').replace(/"/g, '""')}"`,
    `"${(p.author_branch || '').replace(/"/g, '""')}"`,
    p.author_grad_year ?? '',
    `"${(p.status || '').replace(/"/g, '""')}"`,
    `"${(p.tech_stacks || []).filter(Boolean).join(', ').replace(/"/g, '""')}"`,
    `"${(p.live_link || '').replace(/"/g, '""')}"`,
    `"${p.created_at ? new Date(p.created_at).toLocaleDateString() : ''}"`,
  ]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${college}-${department}-projects-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

interface Profile {
  college_name?: string;
  branch?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
const FacultyDashboard = ({ profile }: { profile: Profile | null }) => {
  const navigate = useNavigate();

  const [projects, setProjects]   = useState<DeptProject[]>([]);
  const [stats, setStats]         = useState<DeptStats | null>(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');

  // Filters
  const [search, setSearch]       = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterYear, setFilterYear]     = useState('');
  const [filterTech, setFilterTech]     = useState('');
  const [showFilters, setShowFilters]   = useState(false);

  const activeFilterCount = (filterStatus ? 1 : 0) + (filterYear ? 1 : 0) + (filterTech ? 1 : 0);

  const fetchDept = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search)       params.set('search', search);
      if (filterStatus) params.set('status', filterStatus);
      if (filterYear)   params.set('gradYear', filterYear);
      if (filterTech)   params.set('tech', filterTech);
      const data = await api.get<{ error?: string; projects?: DeptProject[]; stats?: DeptStats }>(`/api/projects/department?${params.toString()}`);
      if (data.error) throw new Error(data.error);
      setProjects(data.projects ?? []);
      setStats(data.stats ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load department projects');
    } finally {
      setLoading(false);
    }
  }, [search, filterStatus, filterYear, filterTech]);

  useEffect(() => { fetchDept(); }, [fetchDept]);

  const clearFilters = () => { setFilterStatus(''); setFilterYear(''); setFilterTech(''); };

  const college    = profile?.college_name ?? 'Your College';
  const department = profile?.branch ?? 'Your Department';

  // ── Collect all unique techs (case-insensitive dedup, preserve original casing of first seen)
  const allTechs = (() => {
    const seen = new Map<string, string>();
    projects.flatMap(p => (p.tech_stacks ?? []).filter(Boolean)).forEach(t => {
      const key = t.toLowerCase();
      if (!seen.has(key)) seen.set(key, t);
    });
    return [...seen.values()].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  })();

  return (
    <div className="space-y-6">

      {/* ── Stats cards ───────────────────────────────────────────────────── */}
      {stats && !loading && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            icon={BookOpen} color="text-blue-400" bg="bg-blue-500/10"
            label="Total Projects" value={stats.total}
          />
          <StatCard
            icon={CheckCircle2} color="text-emerald-400" bg="bg-emerald-500/10"
            label="Handover Ready" value={stats.byStatus?.['Handover Ready'] ?? 0}
          />
          <StatCard
            icon={Wrench} color="text-yellow-400" bg="bg-yellow-500/10"
            label="Need Maintainers" value={stats.byStatus?.['Need Maintainers'] ?? 0}
          />
          <StatCard
            icon={GraduationCap} color="text-purple-400" bg="bg-purple-500/10"
            label="Active FYPs" value={stats.byStatus?.['Active FYP'] ?? 0}
          />
        </div>
      )}

      {/* ── Top tech stacks bar chart ─────────────────────────────────────── */}
      {stats?.topTechs && stats.topTechs.length > 0 && !loading && (
        <div className="glass rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={15} className="text-cyan-400" />
            <h3 className="text-sm font-semibold text-gray-200">Top Technologies Used</h3>
          </div>
          <div className="space-y-2">
            {stats.topTechs.map(({ name, count }) => {
              const pct = Math.round((count / stats.total) * 100);
              return (
                <div key={name} className="flex items-center gap-3">
                  <span className="text-xs text-gray-400 w-24 truncate shrink-0">{name}</span>
                  <div className="flex-1 bg-slate-700/50 rounded-full h-2">
                    <div
                      className="bg-cyan-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-gray-400 w-8 text-right shrink-0">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Status distribution (by year) ────────────────────────────────── */}
      {stats?.byYear && Object.keys(stats.byYear).length > 1 && !loading && (
        <div className="glass rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <GraduationCap size={15} className="text-purple-400" />
            <h3 className="text-sm font-semibold text-gray-200">Projects by Graduation Year</h3>
          </div>
          <div className="flex flex-wrap gap-3">
            {Object.entries(stats.byYear).sort((a, b) => Number(b[0]) - Number(a[0])).map(([year, count]) => (
              <div key={year} className="flex items-center gap-2 bg-slate-800/60 px-3 py-2 rounded-lg">
                <span className="text-xs text-gray-400">Class of {year}</span>
                <span className="text-sm font-bold text-white">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Search + filter bar ───────────────────────────────────────────── */}
      <div className="flex gap-3 items-center">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search projects by title or keyword..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-full py-2.5 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white">
              <X size={13} />
            </button>
          )}
        </div>

        <button
          onClick={() => setShowFilters(v => !v)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full border text-sm font-medium transition shrink-0 ${
            activeFilterCount > 0
              ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
              : 'bg-slate-800/50 border-slate-700 text-gray-300 hover:border-slate-600'
          }`}
        >
          <Filter size={14} />
          Filters
          {activeFilterCount > 0 && (
            <span className="bg-indigo-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">
              {activeFilterCount}
            </span>
          )}
          {showFilters ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>

        <button
          onClick={() => exportCSV(projects, college, department)}
          disabled={projects.length === 0}
          title="Export to CSV"
          className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-700 bg-slate-800/50 text-gray-300 hover:text-white hover:border-slate-500 text-sm transition disabled:opacity-40 shrink-0"
        >
          <Download size={14} />
          <span className="hidden sm:inline">Export CSV</span>
        </button>

        <button onClick={fetchDept} title="Refresh" className="p-2.5 rounded-full border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* ── Filter panel ─────────────────────────────────────────────────── */}
      {showFilters && (
        <div className="glass rounded-xl p-4 flex flex-wrap gap-4 items-end">
          {/* Status */}
          <div className="flex-1 min-w-[140px]">
            <label className="text-xs text-gray-400 mb-1 block">Status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* Graduation Year */}
          <div className="flex-1 min-w-[130px]">
            <label className="text-xs text-gray-400 mb-1 block">Graduation Year</label>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Years</option>
              {GRAD_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          {/* Tech Stack */}
          <div className="flex-1 min-w-[150px]">
            <label className="text-xs text-gray-400 mb-1 block">Tech Stack</label>
            <select
              value={filterTech}
              onChange={(e) => setFilterTech(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Technologies</option>
              {allTechs.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          {activeFilterCount > 0 && (
            <button
              onClick={clearFilters}
              className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm text-red-400 hover:text-red-300 transition"
            >
              Clear All
            </button>
          )}
        </div>
      )}

      {/* ── Active filter chips ───────────────────────────────────────────── */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {filterStatus && (
            <span onClick={() => setFilterStatus('')}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs cursor-pointer hover:bg-indigo-500/25">
              {filterStatus} <X size={10} />
            </span>
          )}
          {filterYear && (
            <span onClick={() => setFilterYear('')}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs cursor-pointer hover:bg-purple-500/25">
              Class of {filterYear} <X size={10} />
            </span>
          )}
          {filterTech && (
            <span onClick={() => setFilterTech('')}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs cursor-pointer hover:bg-cyan-500/25">
              {filterTech} <X size={10} />
            </span>
          )}
        </div>
      )}

      {/* ── Project list ──────────────────────────────────────────────────── */}
      {loading && <DeptSkeleton />}

      {error && (
        <div className="glass rounded-xl p-8 text-center text-red-400">{error}</div>
      )}

      {!loading && !error && projects.length === 0 && (
        <div className="glass rounded-2xl p-12 text-center">
          <BookOpen size={48} className="text-indigo-400/30 mx-auto mb-4" strokeWidth={1} />
          <p className="text-white font-semibold">
            {activeFilterCount > 0 || search ? 'No projects match your filters' : `No projects from ${department} yet`}
          </p>
          <p className="text-gray-500 text-sm mt-2 max-w-sm mx-auto">
            {activeFilterCount > 0 || search
              ? 'Try adjusting your filters.'
              : 'Students from your department will appear here once they add projects to the vault.'}
          </p>
          {(activeFilterCount > 0 || search) && (
            <button onClick={() => { clearFilters(); setSearch(''); }}
              className="mt-4 px-5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm transition">
              Clear Filters
            </button>
          )}
        </div>
      )}

      {!loading && !error && projects.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs text-gray-500 px-1">
            {projects.length} project{projects.length !== 1 ? 's' : ''} found
          </p>
          {projects.map(p => (
            <DeptProjectRow
              key={p.id}
              project={p}
              onView={() => navigate(`/project/${p.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ── Sub-components ─────────────────────────────────────────────────────────────

interface StatCardProps {
  icon: LucideIcon;
  color: string;
  bg: string;
  label: string;
  value: number;
}

const StatCard = ({ icon: Icon, color, bg, label, value }: StatCardProps) => (
  <div className="glass rounded-xl p-4 flex items-center gap-3">
    <div className={`${bg} p-2.5 rounded-lg`}>
      <Icon size={18} className={color} />
    </div>
    <div>
      <p className="text-2xl font-bold text-white leading-none">{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
    </div>
  </div>
);

interface DeptProjectRowProps {
  project: DeptProject;
  onView: () => void;
}

const DeptProjectRow = ({ project: p, onView }: DeptProjectRowProps) => {
  const badge = statusColors[p.status ?? 'Unknown'] ?? statusColors['Unknown'];
  return (
    <div
      onClick={onView}
      className="glass rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 cursor-pointer hover:border-indigo-500/40 transition group"
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="font-semibold text-sm group-hover:text-indigo-300 transition truncate">{p.title}</h4>
          {p.status && (
            <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${badge.badge}`}>{p.status}</span>
          )}
        </div>
        <p className="text-xs text-gray-400 mt-0.5">
          {p.author_name}
          {p.author_branch ? ` · ${p.author_branch}` : ''}
          {p.author_grad_year ? ` · Class of ${p.author_grad_year}` : ''}
        </p>
        {p.description && (
          <p className="text-xs text-gray-500 mt-1 line-clamp-1">{p.description}</p>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {/* Tech tags — first 3 */}
        <div className="hidden sm:flex flex-wrap gap-1">
          {(p.tech_stacks ?? []).filter(Boolean).slice(0, 3).map(t => (
            <span key={t} className="bg-slate-700 px-2 py-0.5 rounded text-xs">{t}</span>
          ))}
        </div>

        {p.live_link && (
          <a
            href={p.live_link}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            className="text-cyan-400 hover:text-cyan-300 transition"
            title="View project"
          >
            <ExternalLink size={14} />
          </a>
        )}

        {p.doc_url && (
          <button
            onClick={async (e) => {
              e.stopPropagation();
              const token = localStorage.getItem('token');
              const res = await fetch(`${BASE_URL}/api/projects/${p.id}/doc`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              const { url } = await res.json() as { url?: string };
              if (url) window.open(url, '_blank');
            }}
            className="text-blue-400 hover:text-blue-300 transition text-xs"
            title="View report"
          >
            📄
          </button>
        )}
      </div>
    </div>
  );
};

const DeptSkeleton = () => (
  <div className="space-y-3">
    {[1, 2, 3, 4].map(i => (
      <div key={i} className="glass rounded-xl p-4 animate-pulse">
        <div className="h-4 bg-slate-700 rounded w-1/2 mb-2" />
        <div className="h-3 bg-slate-700/60 rounded w-1/3" />
      </div>
    ))}
  </div>
);

export default FacultyDashboard;
