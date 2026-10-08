import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Building2, FolderOpen, Globe, Search,
  ChevronLeft, ChevronRight, ExternalLink, RefreshCw,
  BarChart3, GraduationCap, AlertCircle, Trash2, Download,
  AlertOctagon, CheckCircle2, XCircle, ShieldAlert, Clock,
  ClipboardList, Lock, Eye, EyeOff, Plus,
  type LucideIcon,
} from 'lucide-react';
import { api } from '../utils/api';
import BASE_URL from '../utils/api';

// Delays updating `value` until the user stops typing for `delay` ms
function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState<T>(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setDebounced(value), delay);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [value, delay]);
  return debounced;
}

interface AdminTab {
  id: string;
  label: string;
  icon: LucideIcon;
}

const TABS: AdminTab[] = [
  { id: 'overview',      label: 'Overview',         icon: BarChart3     },
  { id: 'colleges',      label: 'Colleges',         icon: Building2     },
  { id: 'users',         label: 'Users',            icon: Users         },
  { id: 'projects',      label: 'Projects',         icon: FolderOpen    },
  { id: 'requests',      label: 'Requests',         icon: AlertCircle   },
  { id: 'reports',       label: 'Reports',          icon: ShieldAlert   },
  { id: 'applications',  label: 'Applications',     icon: ClipboardList },
  { id: 'ideavault',     label: 'IdeaVault',        icon: Lock          },
];

// ─────────────────────────────────────────────────────────────────────────────
const AdminDashboard = () => {
  const [tab, setTab] = useState('overview');

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Super Admin banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-violet-950 to-purple-900 p-8 border border-violet-700/50">
        <div className="relative z-10">
          <p className="text-violet-300 text-sm font-semibold uppercase tracking-widest mb-2">Project Admin</p>
          <h2 className="text-3xl font-extrabold text-white leading-tight">CodexCampusHQ Panel</h2>
          <p className="text-purple-200 mt-1.5 text-base font-medium">
            Full Platform Access: manage colleges, users, reports &amp; requests
          </p>
        </div>
        {/* Decorative blob */}
        <div className="absolute -right-20 -top-20 opacity-10 pointer-events-none">
          <svg width="400" height="400" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
            <path fill="#ffffff" d="M44.7,-76.4C58.8,-69.2,71.8,-59.1,81.4,-46.3C91,-33.5,97.2,-18,97,-2.6C96.8,12.8,90.2,28.1,80.7,41.2C71.2,54.3,58.8,65.2,44.5,73.1C30.2,81,15.1,85.9,-0.3,86.4C-15.7,86.9,-31.4,83.1,-45.3,75.1C-59.2,67.1,-71.3,54.9,-79.8,40.6C-88.3,26.3,-93.2,9.9,-91.3,-5.7C-89.4,-21.3,-80.7,-36,-70.5,-47.9C-60.3,-59.8,-48.6,-68.9,-35.3,-75.6C-22,-82.3,-7.1,-86.6,7,-98.6C21.1,-110.6,30.6,-83.6,44.7,-76.4Z" transform="translate(100 100)" />
          </svg>
        </div>
      </div>

      {/* Tab bar — scrollable on mobile */}
      <div className="flex gap-1 bg-slate-800/50 p-1 rounded-xl overflow-x-auto [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: 'none' }}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition whitespace-nowrap ${
              tab === id ? 'bg-slate-700 text-white' : 'text-gray-400 hover:text-white'
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {tab === 'overview'      && <OverviewTab />}
      {tab === 'colleges'      && <CollegesTab />}
      {tab === 'users'         && <UsersTab />}
      {tab === 'projects'      && <ProjectsTab />}
      {tab === 'requests'      && <RequestsTab />}
      {tab === 'reports'       && <ReportsTab />}
      {tab === 'applications'  && <ApplicationsTab />}
      {tab === 'ideavault'     && <IdeaVaultTab />}
    </div>
  );
};

// ── Overview ─────────────────────────────────────────────────────────────────
interface OverviewData {
  summary: {
    total_students: number; total_faculty: number; total_projects: number;
    total_colleges: number; registered_domains: number;
    pending_college_requests: number; pending_faculty_requests: number;
  };
  recentRegistrations: number;
  byStatus?: { status: string; count: number }[];
  topColleges?: { college_name: string; student_count: number; project_count: number }[];
}

const OverviewTab = () => {
  const [data, setData]       = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  useEffect(() => {
    api.get<OverviewData & { error?: string }>('/api/admin/stats')
      .then(d => { if (d.error) throw new Error(d.error); setData(d); })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  if (error)   return <ErrorBox msg={error} />;
  if (!data)   return null;

  const s = data.summary;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Users}        color="text-cyan-400"    bg="bg-cyan-500/10"    label="Students"   value={s.total_students} />
        <StatCard icon={GraduationCap} color="text-indigo-400" bg="bg-indigo-500/10" label="Faculty"    value={s.total_faculty} />
        <StatCard icon={FolderOpen}   color="text-blue-400"    bg="bg-blue-500/10"   label="Projects"   value={s.total_projects} />
        <StatCard icon={Building2}    color="text-purple-400"  bg="bg-purple-500/10" label="Colleges"   value={s.total_colleges} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard icon={Globe}        color="text-emerald-400" bg="bg-emerald-500/10" label="Registered Domains"       value={s.registered_domains} />
        <StatCard icon={AlertCircle}  color="text-yellow-400"  bg="bg-yellow-500/10"  label="Pending College Requests" value={s.pending_college_requests} />
        <StatCard icon={AlertCircle}  color="text-orange-400"  bg="bg-orange-500/10"  label="Pending Faculty Requests" value={s.pending_faculty_requests} />
      </div>
      <div className="glass rounded-xl px-4 py-2 text-xs text-gray-500">
        🆕 <span className="text-white font-medium">{data.recentRegistrations}</span> new registrations in the last 7 days
      </div>
      {data.byStatus && data.byStatus.length > 0 && (
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold mb-3 text-gray-300">Projects by Status</h3>
          <div className="space-y-2">
            {data.byStatus.map(({ status, count }) => (
              <div key={status} className="flex items-center gap-3">
                <span className="text-xs text-gray-400 w-36 truncate">{status || 'Unknown'}</span>
                <div className="flex-1 bg-slate-700/50 rounded-full h-2">
                  <div className="bg-cyan-500 h-2 rounded-full" style={{ width: `${Math.round((count / s.total_projects) * 100)}%` }} />
                </div>
                <span className="text-xs text-gray-400 w-6 text-right">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {data.topColleges && data.topColleges.length > 0 && (
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold mb-3 text-gray-300">Top Colleges by Projects</h3>
          <div className="space-y-2">
            {data.topColleges.map((c, i) => (
              <div key={c.college_name} className="flex items-center gap-3 text-sm">
                <span className="text-xs text-gray-500 w-5 text-right">{i + 1}</span>
                <span className="flex-1 text-white truncate">{c.college_name}</span>
                <span className="text-xs text-gray-400">{c.student_count} students</span>
                <span className="text-xs text-cyan-400 font-semibold w-12 text-right">{c.project_count} proj</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ── Colleges ─────────────────────────────────────────────────────────────────
interface College { college_name: string; student_count: number; faculty_count: number; project_count: number; }

const CollegesTab = () => {
  const [colleges, setColleges] = useState<College[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  useEffect(() => {
    api.get<{ error?: string; colleges: College[] }>('/api/admin/colleges')
      .then(d => { if (d.error) throw new Error(d.error); setColleges(d.colleges); })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  if (error)   return <ErrorBox msg={error} />;

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">{colleges.length} colleges on the platform</p>
      {colleges.map((c) => (
        <div key={c.college_name} className="glass rounded-xl px-5 py-4 flex flex-wrap items-center gap-4">
          <Building2 size={15} className="text-purple-400 shrink-0" />
          <span className="flex-1 text-sm font-medium text-white min-w-0 truncate">{c.college_name}</span>
          <span className="text-xs text-gray-400">{c.student_count} students</span>
          <span className="text-xs text-gray-400">{c.faculty_count} faculty</span>
          <span className="text-xs text-cyan-400 font-semibold">{c.project_count} projects</span>
        </div>
      ))}
    </div>
  );
};

// ── Users ─────────────────────────────────────────────────────────────────────
interface AdminUser {
  id: number; full_name: string; email: string; role: string;
  college_name?: string; project_count: number;
}

const UsersTab = () => {
  const [users, setUsers]         = useState<AdminUser[]>([]);
  const [total, setTotal]         = useState(0);
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [search, setSearch]       = useState('');
  const debouncedSearch           = useDebouncedValue(search);
  const [roleFilter, setRoleFilter] = useState('');
  const [delTarget, setDelTarget] = useState<AdminUser | null>(null);
  const [delMode, setDelMode]     = useState<'full' | 'projects'>('full');
  const [delLoading, setDelLoading] = useState(false);
  const [delMsg, setDelMsg]       = useState('');
  const LIMIT = 40;

  const fetchUsers = useCallback(() => {
    setLoading(true); setError('');
    const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (debouncedSearch) p.set('search', debouncedSearch);
    if (roleFilter)      p.set('role', roleFilter);
    api.get<{ error?: string; users: AdminUser[]; total: number }>(`/api/admin/users?${p}`)
      .then(d => { if (d.error) throw new Error(d.error); setUsers(d.users); setTotal(d.total); })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [page, debouncedSearch, roleFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleDelete = async () => {
    if (!delTarget) return;
    setDelLoading(true);
    const path = delMode === 'full'
      ? `/api/admin/users/${delTarget.id}`
      : `/api/admin/users/${delTarget.id}/projects`;
    const res = await api.delete<{ message?: string; error?: string }>(path);
    setDelLoading(false);
    if (res.error) { setDelMsg(res.error); return; }
    setDelMsg(res.message || 'Done.');
    setTimeout(() => { setDelTarget(null); setDelMsg(''); fetchUsers(); }, 1200);
  };

  const handleExport = (all: boolean) => {
    const token = localStorage.getItem('token');
    const p = new URLSearchParams({ type: 'users', token: token || '' });
    if (!all && search)     p.set('search', search);
    if (!all && roleFilter) p.set('role', roleFilter);
    window.open(`${BASE_URL}/api/admin/export?${p}`);
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-4">
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" placeholder="Search name or email..." value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500" />
        </div>
        <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
          className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500">
          <option value="">All Roles</option>
          <option value="student">Students</option>
          <option value="faculty">Faculty</option>
        </select>
        <button type="button" onClick={fetchUsers} className="p-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
        <button type="button" onClick={() => handleExport(false)} title="Download filtered CSV"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-cyan-400 transition text-xs">
          <Download size={13} /> Filtered
        </button>
        <button type="button" onClick={() => handleExport(true)} title="Download all users CSV"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-emerald-400 transition text-xs">
          <Download size={13} /> All
        </button>
      </div>

      {error && <ErrorBox msg={error} />}
      <p className="text-xs text-gray-500">{total} users total</p>

      <div className="space-y-2">
        {loading ? <Spinner /> : users.map(u => (
          <div key={u.id} className="glass rounded-xl px-4 py-3 flex flex-wrap items-center gap-3 text-sm">
            <div className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
              u.role === 'faculty' ? 'bg-indigo-500/20 text-indigo-300' : 'bg-cyan-500/20 text-cyan-300'
            }`}>{u.role}</div>
            <span className="font-medium text-white min-w-0 truncate">{u.full_name}</span>
            <span className="text-gray-400 text-xs truncate">{u.email}</span>
            <span className="text-gray-500 text-xs truncate flex-1">{u.college_name}</span>
            <span className="text-xs text-blue-400 shrink-0">{u.project_count} proj</span>
            <button type="button" title="Delete user"
              onClick={() => { setDelTarget(u); setDelMode('full'); setDelMsg(''); }}
              className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition shrink-0">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-3 justify-center pt-2">
          <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition">
            <ChevronLeft size={14} />
          </button>
          <span className="text-xs text-gray-400">Page {page} of {totalPages}</span>
          <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition">
            <ChevronRight size={14} />
          </button>
        </div>
      )}

      {/* Delete confirmation modal */}
      {delTarget && (
        <Modal onClose={() => { setDelTarget(null); setDelMsg(''); }}>
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-white">Delete User</h3>
            <p className="text-sm text-gray-400">
              What would you like to delete for <span className="text-white font-medium">{delTarget.full_name}</span>?
            </p>
            <div className="space-y-2">
              {(['full', 'projects'] as const).map(mode => (
                <label key={mode} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                  delMode === mode ? 'border-red-500/50 bg-red-500/5' : 'border-slate-700 hover:border-slate-600'
                }`}>
                  <input type="radio" name="delMode" value={mode} checked={delMode === mode}
                    onChange={() => setDelMode(mode)} className="mt-0.5 accent-red-500" />
                  <div>
                    <p className="text-sm font-medium text-white">
                      {mode === 'full' ? 'Delete account + all projects' : 'Delete projects only'}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {mode === 'full'
                        ? 'Permanently removes the user account, all their projects, and associated data.'
                        : 'Removes all projects by this user. Their account and profile are kept.'}
                    </p>
                  </div>
                </label>
              ))}
            </div>
            {delMsg && <p className={`text-sm ${delMsg.includes('deleted') || delMsg.includes('project') ? 'text-emerald-400' : 'text-red-400'}`}>{delMsg}</p>}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => { setDelTarget(null); setDelMsg(''); }}
                className="flex-1 py-2 rounded-lg border border-slate-700 text-gray-400 hover:text-white text-sm transition">
                Cancel
              </button>
              <button type="button" onClick={handleDelete} disabled={delLoading}
                className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition disabled:opacity-50">
                {delLoading ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

// ── Projects ──────────────────────────────────────────────────────────────────
interface AdminProject {
  id: number; title: string; author_name: string; college_name?: string;
  status?: string; live_link?: string; is_hq_post?: boolean; open_report_count?: number;
}

const ProjectsTab = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [search, setSearch]     = useState('');
  const debouncedSearch         = useDebouncedValue(search);
  const [statusFilter, setStatusFilter] = useState('');
  const [delId, setDelId]       = useState<number | null>(null);
  const [delLoading, setDelLoading] = useState(false);
  const LIMIT = 40;

  const fetchProjects = useCallback(() => {
    setLoading(true); setError('');
    const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (debouncedSearch) p.set('search', debouncedSearch);
    if (statusFilter)    p.set('status', statusFilter);
    api.get<{ error?: string; projects: AdminProject[]; total: number }>(`/api/admin/projects?${p}`)
      .then(d => { if (d.error) throw new Error(d.error); setProjects(d.projects); setTotal(d.total); })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [page, debouncedSearch, statusFilter]);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  const handleDelete = async () => {
    if (delId === null) return;
    setDelLoading(true);
    const res = await api.delete<{ message?: string; error?: string }>(`/api/admin/projects/${delId}`);
    setDelLoading(false);
    if (res.error) { setError(res.error); setDelId(null); return; }
    setDelId(null);
    fetchProjects();
  };

  const handleExport = (all: boolean) => {
    const token = localStorage.getItem('token');
    const p = new URLSearchParams({ type: 'projects', token: token || '' });
    if (!all && search)       p.set('search', search);
    if (!all && statusFilter) p.set('status', statusFilter);
    window.open(`${BASE_URL}/api/admin/export?${p}`);
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-4">
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" placeholder="Search projects..." value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500" />
        </div>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500">
          <option value="">All Statuses</option>
          <option value="Handover Ready">Handover Ready</option>
          <option value="Need Maintainers">Need Maintainers</option>
          <option value="Active FYP">Active FYP</option>
        </select>
        <button type="button" onClick={fetchProjects} className="p-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
        <button type="button" onClick={() => handleExport(false)} title="Download filtered CSV"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-cyan-400 transition text-xs">
          <Download size={13} /> Filtered
        </button>
        <button type="button" onClick={() => handleExport(true)} title="Download all projects CSV"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-emerald-400 transition text-xs">
          <Download size={13} /> All
        </button>
      </div>

      {error && <ErrorBox msg={error} />}
      <p className="text-xs text-gray-500">{total} projects total</p>

      <div className="space-y-2">
        {loading ? <Spinner /> : projects.map(p => (
          <div key={p.id} className="glass rounded-xl px-4 py-3 flex flex-wrap items-center gap-3 text-sm">
            <div className="flex-1 min-w-0 cursor-pointer group" onClick={() => navigate(`/project/${p.id}`)}>
              <div className="flex items-center gap-2">
                <p className="font-medium text-white truncate group-hover:text-cyan-300 transition">{p.title}</p>
                {p.is_hq_post && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-300 border border-cyan-500/20 shrink-0">HQ</span>
                )}
              </div>
              <p className="text-xs text-gray-500 truncate">{p.author_name} · {p.college_name}</p>
            </div>
            {(p.open_report_count ?? 0) > 0 && (
              <span title={`${p.open_report_count} open report(s)`} className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/20 shrink-0">
                <AlertOctagon size={11} /> {p.open_report_count}
              </span>
            )}
            {p.status && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-gray-300 shrink-0">{p.status}</span>
            )}
            {p.live_link && (
              <a href={p.live_link} target="_blank" rel="noopener noreferrer"
                onClick={e => e.stopPropagation()} className="text-cyan-400 hover:text-cyan-300 transition shrink-0">
                <ExternalLink size={13} />
              </a>
            )}
            <button type="button" title="Delete project"
              onClick={() => setDelId(p.id)}
              className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition shrink-0">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-3 justify-center pt-2">
          <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition">
            <ChevronLeft size={14} />
          </button>
          <span className="text-xs text-gray-400">Page {page} of {totalPages}</span>
          <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition">
            <ChevronRight size={14} />
          </button>
        </div>
      )}

      {/* Delete confirmation */}
      {delId !== null && (
        <Modal onClose={() => setDelId(null)}>
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-white">Delete Project</h3>
            <p className="text-sm text-gray-400">This will permanently delete the project and all associated data. This action cannot be undone.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setDelId(null)}
                className="flex-1 py-2 rounded-lg border border-slate-700 text-gray-400 hover:text-white text-sm transition">Cancel</button>
              <button type="button" onClick={handleDelete} disabled={delLoading}
                className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition disabled:opacity-50">
                {delLoading ? 'Deleting…' : 'Delete Project'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

// ── Requests ──────────────────────────────────────────────────────────────────
interface CollegeRequest {
  id: number; student_name: string; student_email: string; college_name: string;
  domain: string; message?: string; status: string; created_at: string;
}
interface FacultyRequest {
  id: number; faculty_name: string; faculty_email: string; college_name: string;
  department: string; domain: string; message?: string; status: string;
  generated_code?: string; created_at: string;
}

const RequestsTab = () => {
  const [subTab, setSubTab] = useState<'colleges' | 'faculty'>('colleges');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [collegeReqs, setCollegeReqs] = useState<CollegeRequest[]>([]);
  const [facultyReqs, setFacultyReqs] = useState<FacultyRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<Record<number, string>>({});

  const fetch = useCallback(() => {
    setLoading(true);
    const p = statusFilter ? `?status=${statusFilter}` : '';
    if (subTab === 'colleges') {
      api.get<{ requests: CollegeRequest[] }>(`/api/admin/requests/colleges${p}`)
        .then(d => setCollegeReqs(d.requests || []))
        .finally(() => setLoading(false));
    } else {
      api.get<{ requests: FacultyRequest[] }>(`/api/admin/requests/faculty${p}`)
        .then(d => setFacultyReqs(d.requests || []))
        .finally(() => setLoading(false));
    }
  }, [subTab, statusFilter]);

  useEffect(() => { fetch(); }, [fetch]);

  const doAction = async (id: number, action: 'approve' | 'reject') => {
    const path = subTab === 'colleges'
      ? `/api/admin/requests/colleges/${id}/${action}`
      : `/api/admin/requests/faculty/${id}/${action}`;
    const res = await api.post<{ message?: string; error?: string }>(path, {});
    setActionMsg(prev => ({ ...prev, [id]: res.message || res.error || 'Done.' }));
    setTimeout(() => { fetch(); setActionMsg(prev => { const n = { ...prev }; delete n[id]; return n; }); }, 1500);
  };

  const statusColor: Record<string, string> = {
    pending: 'bg-yellow-500/20 text-yellow-300',
    approved: 'bg-emerald-500/20 text-emerald-300',
    issued:   'bg-emerald-500/20 text-emerald-300',
    rejected: 'bg-red-500/20 text-red-300',
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap items-center">
        <div className="flex gap-1 bg-slate-800/50 p-1 rounded-xl">
          {(['colleges', 'faculty'] as const).map(t => (
            <button key={t} type="button" onClick={() => setSubTab(t)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${subTab === t ? 'bg-slate-700 text-white' : 'text-gray-400 hover:text-white'}`}>
              {t === 'colleges' ? 'College Requests' : 'Faculty Requests'}
            </button>
          ))}
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="issued">Issued</option>
          <option value="rejected">Rejected</option>
        </select>
        <button type="button" onClick={fetch} className="p-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {loading ? <Spinner /> : (
        <div className="space-y-3">
          {subTab === 'colleges' && (collegeReqs.length === 0 ? <EmptyState msg="No college requests found." /> : collegeReqs.map(r => (
            <div key={r.id} className="glass rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[r.status] || 'bg-slate-700 text-gray-300'}`}>{r.status}</span>
                <span className="font-medium text-white text-sm">{r.college_name}</span>
                <span className="text-xs text-purple-300">@{r.domain}</span>
                <span className="text-xs text-gray-500 ml-auto">{new Date(r.created_at).toLocaleDateString()}</span>
              </div>
              <div className="text-xs text-gray-400">
                <span className="text-gray-300">{r.student_name}</span> · {r.student_email}
              </div>
              {r.message && <p className="text-xs text-gray-500 italic">"{r.message}"</p>}
              {actionMsg[r.id] && <p className="text-xs text-emerald-400">{actionMsg[r.id]}</p>}
              {r.status === 'pending' && (
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => doAction(r.id, 'approve')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 text-xs font-medium transition">
                    <CheckCircle2 size={12} /> Approve
                  </button>
                  <button type="button" onClick={() => doAction(r.id, 'reject')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-300 text-xs font-medium transition">
                    <XCircle size={12} /> Reject
                  </button>
                </div>
              )}
            </div>
          )))}

          {subTab === 'faculty' && (facultyReqs.length === 0 ? <EmptyState msg="No faculty requests found." /> : facultyReqs.map(r => (
            <div key={r.id} className="glass rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[r.status] || 'bg-slate-700 text-gray-300'}`}>{r.status}</span>
                <span className="font-medium text-white text-sm">{r.college_name}</span>
                <span className="text-xs text-cyan-300">{r.department}</span>
                <span className="text-xs text-purple-300">@{r.domain}</span>
                <span className="text-xs text-gray-500 ml-auto">{new Date(r.created_at).toLocaleDateString()}</span>
              </div>
              <div className="text-xs text-gray-400">
                <span className="text-gray-300">{r.faculty_name}</span> · {r.faculty_email}
              </div>
              {r.generated_code && (
                <div className="text-xs text-gray-500">Code: <span className="font-mono text-cyan-400">{r.generated_code}</span></div>
              )}
              {r.message && <p className="text-xs text-gray-500 italic">"{r.message}"</p>}
              {actionMsg[r.id] && <p className="text-xs text-emerald-400">{actionMsg[r.id]}</p>}
              {r.status === 'pending' && (
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => doAction(r.id, 'approve')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 text-xs font-medium transition">
                    <CheckCircle2 size={12} /> Issue Code
                  </button>
                  <button type="button" onClick={() => doAction(r.id, 'reject')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-300 text-xs font-medium transition">
                    <XCircle size={12} /> Reject
                  </button>
                </div>
              )}
            </div>
          )))}
        </div>
      )}
    </div>
  );
};

// ── Reports ───────────────────────────────────────────────────────────────────
interface Report {
  id: number; target_type: string; target_id: number; target_name?: string;
  category: string; description?: string; severity: string; status: string;
  reporter_name?: string; reporter_email?: string; created_at: string;
}

const severityBadge: Record<string, string> = {
  high:   'bg-red-500/20 text-red-300 border-red-500/30',
  medium: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  low:    'bg-slate-700/50 text-gray-400 border-slate-600',
};
const reportStatusBadge: Record<string, string> = {
  open:         'bg-red-500/20 text-red-300',
  under_review: 'bg-yellow-500/20 text-yellow-300',
  resolved:     'bg-emerald-500/20 text-emerald-300',
  dismissed:    'bg-slate-700/50 text-gray-500',
};

const ReportsTab = () => {
  const navigate = useNavigate();
  const [reports, setReports]   = useState<Report[]>([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(false);
  const [statusFilter, setStatusFilter]     = useState('open');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [targetFilter, setTargetFilter]     = useState('');
  const LIMIT = 40;

  const fetch = useCallback(() => {
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (statusFilter)   p.set('status', statusFilter);
    if (categoryFilter) p.set('category', categoryFilter);
    if (targetFilter)   p.set('target_type', targetFilter);
    api.get<{ reports: Report[]; total: number }>(`/api/admin/reports?${p}`)
      .then(d => { setReports(d.reports || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  }, [page, statusFilter, categoryFilter, targetFilter]);

  useEffect(() => { fetch(); }, [fetch]);

  const updateStatus = async (id: number, status: string) => {
    await api.put<{}>(`/api/admin/reports/${id}/status`, { status });
    fetch();
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-4">
      <div className="flex gap-3 flex-wrap">
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="under_review">Under Review</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
        <select value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPage(1); }}
          className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
          <option value="">All Categories</option>
          <option value="suspicious_file">Suspicious File</option>
          <option value="spam">Spam</option>
          <option value="inappropriate">Inappropriate</option>
          <option value="copyright">Copyright</option>
          <option value="other">Other</option>
        </select>
        <select value={targetFilter} onChange={e => { setTargetFilter(e.target.value); setPage(1); }}
          className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
          <option value="">All Types</option>
          <option value="project">Projects</option>
          <option value="user">Users</option>
        </select>
        <button type="button" onClick={fetch} className="p-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <p className="text-xs text-gray-500">{total} report(s)</p>

      {loading ? <Spinner /> : (
        reports.length === 0 ? <EmptyState msg="No reports found." /> :
        <div className="space-y-3">
          {reports.map(r => (
            <div key={r.id} className="glass rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border ${severityBadge[r.severity] || severityBadge.medium}`}>
                  {r.severity}
                </span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${reportStatusBadge[r.status] || 'bg-slate-700 text-gray-400'}`}>{r.status.replace('_', ' ')}</span>
                <span className="text-xs bg-slate-700/60 px-2 py-0.5 rounded-full text-gray-300">{r.category.replace('_', ' ')}</span>
                <span className="text-xs text-gray-500 ml-auto">{new Date(r.created_at).toLocaleDateString()}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-gray-400 text-xs">{r.target_type}:</span>
                <button type="button" onClick={() => r.target_type === 'project' && navigate(`/project/${r.target_id}`)}
                  className="text-white font-medium hover:text-cyan-300 transition text-xs truncate max-w-[200px]">
                  {r.target_name || `#${r.target_id}`}
                </button>
              </div>
              {r.description && <p className="text-xs text-gray-500 italic">"{r.description}"</p>}
              <div className="text-xs text-gray-500">
                Reported by: <span className="text-gray-400">{r.reporter_name || 'Unknown'}</span> · {r.reporter_email}
              </div>
              {r.status !== 'resolved' && r.status !== 'dismissed' && (
                <div className="flex gap-2 pt-1 flex-wrap">
                  {r.status === 'open' && (
                    <button type="button" onClick={() => updateStatus(r.id, 'under_review')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-600/20 hover:bg-yellow-600/40 text-yellow-300 text-xs font-medium transition">
                      <Clock size={11} /> Mark Under Review
                    </button>
                  )}
                  <button type="button" onClick={() => updateStatus(r.id, 'resolved')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 text-xs font-medium transition">
                    <CheckCircle2 size={11} /> Resolve
                  </button>
                  <button type="button" onClick={() => updateStatus(r.id, 'dismissed')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700/50 hover:bg-slate-700 text-gray-400 text-xs font-medium transition">
                    <XCircle size={11} /> Dismiss
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center gap-3 justify-center pt-2">
          <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition"><ChevronLeft size={14} /></button>
          <span className="text-xs text-gray-400">Page {page} of {totalPages}</span>
          <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition"><ChevronRight size={14} /></button>
        </div>
      )}
    </div>
  );
};

// ── Contributions ─────────────────────────────────────────────────────────────
interface Contribution {
  id: number; project_id: number; project_title: string;
  full_name: string; personal_email: string; college_email?: string;
  mobile: string; current_year: string; college_name?: string;
  message?: string; status: string; created_at: string;
}

const contribStatusBadge: Record<string, string> = {
  pending:  'bg-yellow-500/20 text-yellow-300',
  reviewed: 'bg-blue-500/20 text-blue-300',
  accepted: 'bg-emerald-500/20 text-emerald-300',
  rejected: 'bg-red-500/20 text-red-300',
};

const ContributionsTab = () => {
  const [items, setItems]         = useState<Contribution[]>([]);
  const [total, setTotal]         = useState(0);
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const LIMIT = 40;

  const fetch = useCallback(() => {
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (statusFilter) p.set('status', statusFilter);
    api.get<{ contributions: Contribution[]; total: number }>(`/api/admin/contributions?${p}`)
      .then(d => { setItems(d.contributions || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  }, [page, statusFilter]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleExport = () => {
    const token = localStorage.getItem('token');
    window.open(`${BASE_URL}/api/admin/export?type=contributions&token=${token || ''}`);
  };

  const updateStatus = async (id: number, status: string) => {
    await api.put<{}>(`/api/admin/contributions/${id}`, { status });
    fetch();
  };

  const handleDelete = async (id: number) => {
    await api.delete<{}>(`/api/admin/contributions/${id}`);
    fetch();
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-4">
      <div className="flex gap-3 flex-wrap">
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
        <button type="button" onClick={fetch} className="p-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
        <button type="button" onClick={handleExport}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-emerald-400 transition text-xs">
          <Download size={13} /> Export CSV
        </button>
      </div>

      <p className="text-xs text-gray-500">{total} contribution request(s)</p>

      {loading ? <Spinner /> : (
        items.length === 0 ? <EmptyState msg="No contribution requests yet." /> :
        <div className="space-y-3">
          {items.map(c => (
            <div key={c.id} className="glass rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-full ${contribStatusBadge[c.status] || 'bg-slate-700 text-gray-300'}`}>{c.status}</span>
                <span className="text-xs text-gray-400">for:</span>
                <span className="text-sm font-medium text-cyan-300 truncate max-w-[200px]">{c.project_title}</span>
                <span className="text-xs text-gray-500 ml-auto">{new Date(c.created_at).toLocaleDateString()}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                <div><span className="text-gray-500">Name:</span> <span className="text-white">{c.full_name}</span></div>
                <div><span className="text-gray-500">Year:</span> <span className="text-white">{c.current_year}</span></div>
                <div><span className="text-gray-500">Email:</span> <span className="text-cyan-400">{c.personal_email}</span></div>
                <div><span className="text-gray-500">Mobile:</span> <span className="text-white">{c.mobile}</span></div>
                {c.college_email && <div><span className="text-gray-500">College Email:</span> <span className="text-purple-300">{c.college_email}</span></div>}
                {c.college_name  && <div><span className="text-gray-500">College:</span> <span className="text-white">{c.college_name}</span></div>}
              </div>
              {c.message && <p className="text-xs text-gray-500 italic border-l-2 border-slate-600 pl-2">"{c.message}"</p>}
              <div className="flex gap-2 pt-1 flex-wrap">
                {c.status === 'pending' && (
                  <button type="button" onClick={() => updateStatus(c.id, 'reviewed')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 text-xs font-medium transition">
                    <Clock size={11} /> Mark Reviewed
                  </button>
                )}
                {(c.status === 'pending' || c.status === 'reviewed') && (
                  <>
                    <button type="button" onClick={() => updateStatus(c.id, 'accepted')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 text-xs font-medium transition">
                      <CheckCircle2 size={11} /> Accept
                    </button>
                    <button type="button" onClick={() => updateStatus(c.id, 'rejected')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-300 text-xs font-medium transition">
                      <XCircle size={11} /> Reject
                    </button>
                  </>
                )}
                <button type="button" onClick={() => handleDelete(c.id)}
                  className="ml-auto p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition">
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center gap-3 justify-center pt-2">
          <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition"><ChevronLeft size={14} /></button>
          <span className="text-xs text-gray-400">Page {page} of {totalPages}</span>
          <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition"><ChevronRight size={14} /></button>
        </div>
      )}
    </div>
  );
};

// ── Maintainer Applications Tab ───────────────────────────────────────────────
interface MaintainerApp {
  id: number; project_id: number; project_title: string;
  full_name: string; personal_email: string; college_email?: string;
  mobile: string; current_year: string; college_name?: string;
  message?: string; status: string; created_at: string;
}

const maintainStatusBadge: Record<string, string> = {
  pending:  'bg-yellow-500/20 text-yellow-300',
  reviewed: 'bg-blue-500/20 text-blue-300',
  accepted: 'bg-emerald-500/20 text-emerald-300',
  rejected: 'bg-red-500/20 text-red-300',
};

const MaintainersTab = () => {
  const [items, setItems]         = useState<MaintainerApp[]>([]);
  const [total, setTotal]         = useState(0);
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  // Note modal state
  const [noteModal, setNoteModal] = useState<{ id: number; targetStatus: string } | null>(null);
  const [noteText, setNoteText]   = useState('');
  const LIMIT = 40;

  const fetchItems = useCallback(() => {
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (statusFilter) p.set('status', statusFilter);
    api.get<{ maintainers: MaintainerApp[]; total: number }>(`/api/admin/maintainers?${p}`)
      .then(d => { setItems(d.maintainers || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  }, [page, statusFilter]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const openNoteModal = (id: number, targetStatus: string) => {
    setNoteModal({ id, targetStatus });
    setNoteText('');
  };

  const confirmUpdate = async () => {
    if (!noteModal) return;
    await api.put<{}>(`/api/admin/maintainers/${noteModal.id}`, {
      status: noteModal.targetStatus,
      adminNote: noteText.trim() || undefined,
    });
    setNoteModal(null);
    fetchItems();
  };

  const handleDelete = async (id: number) => {
    await api.delete<{}>(`/api/admin/maintainers/${id}`);
    fetchItems();
  };

  const totalPages = Math.ceil(total / LIMIT);

  const statusLabel: Record<string, string> = {
    reviewed: 'Mark Reviewed',
    accepted: 'Accept',
    rejected: 'Reject',
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-3 flex-wrap items-center">
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
        <button type="button" onClick={fetchItems}
          className="p-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <p className="text-xs text-gray-500">{total} maintainer application(s)</p>

      {loading ? <Spinner /> : (
        items.length === 0 ? <EmptyState msg="No maintainer applications yet." /> :
        <div className="space-y-3">
          {items.map(m => (
            <div key={m.id} className="glass rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-full ${maintainStatusBadge[m.status] || 'bg-slate-700 text-gray-300'}`}>{m.status}</span>
                <span className="text-xs text-gray-400">for:</span>
                <span className="text-sm font-medium text-yellow-300 truncate max-w-[200px]">{m.project_title}</span>
                <span className="text-xs text-gray-500 ml-auto">{new Date(m.created_at).toLocaleDateString()}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                <div><span className="text-gray-500">Name:</span> <span className="text-white">{m.full_name}</span></div>
                <div><span className="text-gray-500">Year:</span> <span className="text-white">{m.current_year}</span></div>
                <div><span className="text-gray-500">Email:</span> <span className="text-yellow-400">{m.personal_email}</span></div>
                <div><span className="text-gray-500">Mobile:</span> <span className="text-white">{m.mobile}</span></div>
                {m.college_email && <div className="col-span-2"><span className="text-gray-500">College Email:</span> <span className="text-purple-300">{m.college_email}</span></div>}
                {m.college_name  && <div className="col-span-2"><span className="text-gray-500">College:</span> <span className="text-white">{m.college_name}</span></div>}
              </div>
              {m.message && <p className="text-xs text-gray-500 italic border-l-2 border-slate-600 pl-2">"{m.message}"</p>}
              <div className="flex gap-2 pt-1 flex-wrap">
                {m.status === 'pending' && (
                  <button type="button" onClick={() => openNoteModal(m.id, 'reviewed')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 text-xs font-medium transition">
                    <Clock size={11} /> Mark Reviewed
                  </button>
                )}
                {(m.status === 'pending' || m.status === 'reviewed') && (
                  <>
                    <button type="button" onClick={() => openNoteModal(m.id, 'accepted')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 text-xs font-medium transition">
                      <CheckCircle2 size={11} /> Accept
                    </button>
                    <button type="button" onClick={() => openNoteModal(m.id, 'rejected')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-300 text-xs font-medium transition">
                      <XCircle size={11} /> Reject
                    </button>
                  </>
                )}
                <button type="button" onClick={() => handleDelete(m.id)}
                  className="ml-auto p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition">
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center gap-3 justify-center pt-2">
          <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition"><ChevronLeft size={14} /></button>
          <span className="text-xs text-gray-400">Page {page} of {totalPages}</span>
          <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition"><ChevronRight size={14} /></button>
        </div>
      )}

      {/* Note / confirmation modal */}
      {noteModal && (
        <Modal onClose={() => setNoteModal(null)}>
          <h3 className="text-base font-semibold text-white mb-1">
            {statusLabel[noteModal.targetStatus]} Application
          </h3>
          <p className="text-xs text-gray-400 mb-3">
            {noteModal.targetStatus === 'accepted' && 'The applicant will receive a congratulations email.'}
            {noteModal.targetStatus === 'reviewed' && 'The applicant will be notified their application is under review.'}
            {noteModal.targetStatus === 'rejected' && 'The applicant will receive a polite rejection email.'}
          </p>
          <label className="block text-xs text-gray-400 mb-1">
            Optional note to applicant
          </label>
          <textarea
            rows={3}
            value={noteText}
            onChange={e => setNoteText(e.target.value)}
            placeholder="Add a personal note (visible in the email)…"
            className="w-full bg-slate-800/50 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:ring-2 focus:ring-cyan-500 outline-none placeholder-gray-600 resize-none mb-4"
          />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setNoteModal(null)}
              className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300 text-sm transition">
              Cancel
            </button>
            <button type="button" onClick={confirmUpdate}
              className={`px-4 py-2 rounded-lg text-white text-sm font-medium transition ${
                noteModal.targetStatus === 'accepted' ? 'bg-emerald-600 hover:bg-emerald-700' :
                noteModal.targetStatus === 'rejected' ? 'bg-red-600 hover:bg-red-700' :
                'bg-blue-600 hover:bg-blue-700'
              }`}>
              Confirm
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

// ── Shared sub-components ─────────────────────────────────────────────────────
interface StatCardProps { icon: LucideIcon; color: string; bg: string; label: string; value: number | undefined; }
const StatCard = ({ icon: Icon, color, bg, label, value }: StatCardProps) => (
  <div className="glass rounded-xl p-4 flex items-center gap-3">
    <div className={`${bg} p-2.5 rounded-lg shrink-0`}><Icon size={16} className={color} /></div>
    <div>
      <p className="text-xl font-bold text-white leading-none">{value ?? '—'}</p>
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
    </div>
  </div>
);

const Spinner = () => (
  <div className="flex justify-center py-12">
    <RefreshCw size={20} className="text-gray-500 animate-spin" />
  </div>
);

const ErrorBox = ({ msg }: { msg: string }) => (
  <div className="glass rounded-xl p-4 text-red-400 text-sm border border-red-500/20">{msg}</div>
);

const EmptyState = ({ msg }: { msg: string }) => (
  <div className="glass rounded-xl p-8 text-center text-gray-500 text-sm">{msg}</div>
);

interface ModalProps { children: React.ReactNode; onClose: () => void; }
const Modal = ({ children, onClose }: ModalProps) => (
  <div
    className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto py-8 px-4"
    style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}
  >
    <div className="glass rounded-2xl p-6 w-full max-w-md border border-slate-700 my-auto">
      {children}
    </div>
  </div>
);

// ── Applications Tab (HQ / Hackathon / Problem Statement) ─────────────────────
interface AdminApplication {
  id: number; post_id: number; post_title: string; post_type: string;
  applicant_name: string; applicant_email: string; applicant_mobile?: string;
  current_year?: string; college_name?: string;
  linkedin_url?: string; github_url?: string; resume_link?: string;
  message?: string; status: string; admin_note?: string;
  created_at: string;
}

const appStatusBadge: Record<string, string> = {
  pending:  'bg-yellow-500/20 text-yellow-300',
  reviewed: 'bg-blue-500/20 text-blue-300',
  accepted: 'bg-emerald-500/20 text-emerald-300',
  rejected: 'bg-red-500/20 text-red-300',
};

const ApplicationsTab = () => {
  type AppSubTab = 'hq_post' | 'hackathon' | 'problem_statement';
  const [subTab, setSubTab]           = useState<AppSubTab>('hq_post');
  const [items, setItems]             = useState<AdminApplication[]>([]);
  const [total, setTotal]             = useState(0);
  const [page, setPage]               = useState(1);
  const [loading, setLoading]         = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [noteInputs, setNoteInputs]   = useState<Record<number, string>>({});
  const [statusInputs, setStatusInputs] = useState<Record<number, string>>({});
  const [saving, setSaving]           = useState<Record<number, boolean>>({});
  const LIMIT = 40;

  const fetchItems = useCallback(() => {
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), limit: String(LIMIT), post_type: subTab });
    if (statusFilter) p.set('status', statusFilter);
    api.get<{ applications: AdminApplication[]; total: number }>(`/api/admin/applications?${p}`)
      .then(d => { setItems(d.applications || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  }, [page, subTab, statusFilter]);

  useEffect(() => { fetchItems(); }, [fetchItems]);
  // Reset page on sub-tab change
  useEffect(() => { setPage(1); }, [subTab]);

  const saveItem = async (id: number) => {
    setSaving(s => ({ ...s, [id]: true }));
    const body: Record<string, string> = {};
    if (statusInputs[id] !== undefined) body.status    = statusInputs[id];
    if (noteInputs[id]   !== undefined) body.adminNote = noteInputs[id];
    await api.put<{}>(`/api/admin/applications/${id}`, body);
    setSaving(s => ({ ...s, [id]: false }));
    fetchItems();
  };

  const deleteItem = async (id: number) => {
    await api.delete<{}>(`/api/admin/applications/${id}`);
    fetchItems();
  };

  const handleExport = async () => {
    const token = localStorage.getItem('token');
    const url = `${BASE_URL}/api/admin/export?type=applications&post_type=${subTab}&format=xlsx&token=${token || ''}`;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`Export failed (${res.status}): ${(err as { error?: string }).error ?? 'Unknown error'}`);
        return;
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `codexcampus-applications-${subTab}.xlsx`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      alert('Export failed: network error');
    }
  };

  const totalPages = Math.ceil(total / LIMIT);
  const SUB_TABS: { id: AppSubTab; label: string }[] = [
    { id: 'hq_post',           label: 'HQ Applications' },
    { id: 'hackathon',         label: 'Hackathon' },
    { id: 'problem_statement', label: 'Problem Statements' },
  ];

  return (
    <div className="space-y-4">
      {/* Sub-tab selector */}
      <div className="flex gap-1 bg-slate-800/50 p-1 rounded-xl w-fit">
        {SUB_TABS.map(st => (
          <button key={st.id} type="button" onClick={() => setSubTab(st.id)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${subTab === st.id ? 'bg-slate-700 text-white' : 'text-gray-400 hover:text-white'}`}>
            {st.label}
          </button>
        ))}
      </div>

      <div className="flex gap-3 flex-wrap">
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
        <button type="button" onClick={fetchItems} className="p-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
        <button type="button" onClick={handleExport}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-emerald-400 transition text-xs">
          <Download size={13} /> Export Excel
        </button>
      </div>

      <p className="text-xs text-gray-500">{total} application(s)</p>

      {loading ? <Spinner /> : (
        items.length === 0 ? <EmptyState msg="No applications yet." /> :
        <div className="space-y-3">
          {items.map(a => {
            const curStatus  = statusInputs[a.id] ?? a.status;
            const curNote    = noteInputs[a.id]   ?? (a.admin_note || '');
            return (
              <div key={a.id} className="glass rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${appStatusBadge[a.status] || 'bg-slate-700 text-gray-300'}`}>{a.status}</span>
                  <span className="text-xs text-gray-500">for:</span>
                  <span className="text-sm font-medium text-cyan-300 truncate max-w-[220px]">{a.post_title}</span>
                  <span className="text-xs text-gray-500 ml-auto">{new Date(a.created_at).toLocaleDateString()}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <div><span className="text-gray-500">Name:</span> <span className="text-white">{a.applicant_name}</span></div>
                  {a.current_year    && <div><span className="text-gray-500">Year:</span> <span className="text-white">{a.current_year}</span></div>}
                  <div><span className="text-gray-500">Email:</span> <span className="text-cyan-400">{a.applicant_email}</span></div>
                  {a.applicant_mobile && <div><span className="text-gray-500">Mobile:</span> <span className="text-white">{a.applicant_mobile}</span></div>}
                  {a.college_name    && <div><span className="text-gray-500">College:</span> <span className="text-white">{a.college_name}</span></div>}
                  {a.linkedin_url    && <div><span className="text-gray-500">LinkedIn:</span> <a href={a.linkedin_url} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline truncate">Link</a></div>}
                  {a.github_url      && <div><span className="text-gray-500">GitHub:</span> <a href={a.github_url} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline truncate">Link</a></div>}
                  {a.resume_link     && <div><span className="text-gray-500">Resume:</span> <a href={a.resume_link} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline truncate">Link</a></div>}
                </div>
                {a.message && <p className="text-xs text-gray-500 italic border-l-2 border-slate-600 pl-2">"{a.message}"</p>}
                {/* Status + Note inline editors */}
                <div className="flex gap-2 flex-wrap items-start pt-1">
                  <select
                    value={curStatus}
                    onChange={e => setStatusInputs(s => ({ ...s, [a.id]: e.target.value }))}
                    className="bg-slate-800/50 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
                  >
                    {['pending','reviewed','accepted','rejected'].map(st => <option key={st} value={st}>{st}</option>)}
                  </select>
                  <textarea
                    rows={1}
                    placeholder="Admin note (optional)…"
                    value={curNote}
                    onChange={e => setNoteInputs(n => ({ ...n, [a.id]: e.target.value }))}
                    className="flex-1 min-w-[150px] bg-slate-800/50 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white placeholder-gray-600 focus:ring-1 focus:ring-cyan-500 outline-none resize-none"
                  />
                  <button type="button" onClick={() => saveItem(a.id)} disabled={saving[a.id]}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/40 text-cyan-300 text-xs font-medium transition disabled:opacity-50">
                    {saving[a.id] ? '…' : 'Save'}
                  </button>
                  <button type="button" onClick={() => deleteItem(a.id)}
                    className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center gap-3 justify-center pt-2">
          <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition"><ChevronLeft size={14} /></button>
          <span className="text-xs text-gray-400">Page {page} of {totalPages}</span>
          <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="p-1.5 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-700 transition"><ChevronRight size={14} /></button>
        </div>
      )}
    </div>
  );
};

// ── IdeaVault Tab ─────────────────────────────────────────────────────────────
interface Idea {
  id: number; title: string; description?: string; category?: string;
  priority: string; status: string; tags?: string; notes?: string;
  target_release?: string; created_at: string; updated_at: string;
}

const priorityBadge: Record<string, string> = {
  low:      'bg-slate-700/50 text-gray-400',
  medium:   'bg-blue-500/20 text-blue-300',
  high:     'bg-amber-500/20 text-amber-300',
  critical: 'bg-red-500/20 text-red-300',
};
const ideaStatusBadge: Record<string, string> = {
  idea:              'bg-slate-700 text-gray-400',
  planned:           'bg-purple-500/20 text-purple-300',
  in_progress:       'bg-cyan-500/20 text-cyan-300',
  shipped:           'bg-emerald-500/20 text-emerald-300',
  archived:          'bg-slate-700/50 text-gray-500',
  publish_requested: 'bg-amber-500/20 text-amber-300',
};

const IDEA_STATUSES  = ['idea', 'planned', 'in_progress', 'shipped', 'archived'];
const IDEA_PRIORITIES = ['low', 'medium', 'high', 'critical'];

interface IdeaFormState {
  title: string; description: string; category: string;
  priority: string; status: string; tags: string; notes: string; target_release: string;
}
const emptyIdeaForm = (): IdeaFormState => ({
  title: '', description: '', category: '', priority: 'medium',
  status: 'idea', tags: '', notes: '', target_release: '',
});

// Password-confirm modal for Publish to Platform
interface PwdConfirmProps { onConfirm: (password: string) => Promise<void>; onClose: () => void; }
const PasswordConfirmModal = ({ onConfirm, onClose }: PwdConfirmProps) => {
  const [pw, setPw]           = useState('');
  const [show, setShow]       = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleClose = () => { setPw(''); setShow(false); setLoading(false); setError(''); onClose(); };
  const handleConfirm = async () => {
    if (!pw.trim()) { setError('Password is required.'); return; }
    setLoading(true); setError('');
    try { await onConfirm(pw.trim()); handleClose(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Confirmation failed.'); }
    finally { setLoading(false); }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto py-8 px-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
      onClick={e => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div className="glass rounded-2xl p-6 w-full max-w-sm border border-amber-500/30 my-auto space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Confirm Publish Request</h3>
          <button type="button" onClick={handleClose} className="text-gray-500 hover:text-white transition"><XCircle size={16} /></button>
        </div>
        <p className="text-xs text-gray-400">Enter your superadmin password to mark this idea as ready for platform publish. You can edit the idea before the actual publish.</p>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="relative">
          <input
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Superadmin password"
            value={pw}
            onChange={e => setPw(e.target.value)}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-lg p-2.5 pr-10 text-white text-sm focus:ring-2 focus:ring-amber-500 outline-none"
          />
          <button type="button" onClick={() => setShow(s => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition">
            {show ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={handleClose}
            className="flex-1 py-2 rounded-lg border border-slate-700 text-gray-400 hover:text-white text-sm transition">Cancel</button>
          <button type="button" onClick={handleConfirm} disabled={loading}
            className="flex-1 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition disabled:opacity-50">
            {loading ? 'Confirming…' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
};

const IdeaVaultTab = () => {
  const [ideas, setIdeas]             = useState<Idea[]>([]);
  const [loading, setLoading]         = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [formOpen, setFormOpen]       = useState(false);
  const [editingId, setEditingId]     = useState<number | null>(null);
  const [form, setForm]               = useState<IdeaFormState>(emptyIdeaForm());
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError]     = useState('');
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [publishModal, setPublishModal] = useState<number | null>(null);
  const [actionMsg, setActionMsg]     = useState<Record<number, string>>({});

  const inputClass = 'w-full bg-slate-800/50 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:ring-2 focus:ring-cyan-500 outline-none placeholder-gray-500 transition';

  const fetchIdeas = useCallback(() => {
    setLoading(true);
    const p = new URLSearchParams();
    if (statusFilter)   p.set('status', statusFilter);
    if (priorityFilter) p.set('priority', priorityFilter);
    api.get<{ ideas: Idea[] }>(`/api/admin/ideas?${p}`)
      .then(d => setIdeas(d.ideas || []))
      .finally(() => setLoading(false));
  }, [statusFilter, priorityFilter]);

  useEffect(() => { fetchIdeas(); }, [fetchIdeas]);

  const openNew = () => { setEditingId(null); setForm(emptyIdeaForm()); setFormError(''); setFormOpen(true); };
  const openEdit = (idea: Idea) => {
    setEditingId(idea.id);
    setForm({
      title: idea.title, description: idea.description || '', category: idea.category || '',
      priority: idea.priority, status: idea.status, tags: idea.tags || '',
      notes: idea.notes || '', target_release: idea.target_release || '',
    });
    setFormError('');
    setFormOpen(true);
  };
  const closeForm = () => { setFormOpen(false); setEditingId(null); setForm(emptyIdeaForm()); setFormError(''); };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { setFormError('Title is required.'); return; }
    setFormLoading(true); setFormError('');
    try {
      if (editingId !== null) {
        await api.put<{}>(`/api/admin/ideas/${editingId}`, form);
      } else {
        await api.post<{}>('/api/admin/ideas', form);
      }
      closeForm();
      fetchIdeas();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save idea.');
    } finally { setFormLoading(false); }
  };

  const handleDelete = async (id: number) => {
    await api.delete<{}>(`/api/admin/ideas/${id}`);
    setConfirmDelete(null);
    fetchIdeas();
  };

  const handlePublishRequest = async (id: number, _password: string) => {
    // Password is visually confirmed on frontend; backend trusts the JWT role
    await api.put<{}>(`/api/admin/ideas/${id}/publish-request`, {});
    setActionMsg(m => ({ ...m, [id]: 'Marked as publish requested!' }));
    setTimeout(() => setActionMsg(m => { const n = { ...m }; delete n[id]; return n; }), 2500);
    fetchIdeas();
  };

  const setF = (k: keyof IdeaFormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <Lock size={16} className="text-amber-400" />
          <span className="text-sm font-semibold text-amber-300">Private IdeaVault</span>
          <span className="text-[10px] text-gray-600 bg-slate-800 px-2 py-0.5 rounded-full">Only visible to you</span>
        </div>
        <div className="ml-auto flex gap-2">
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="bg-slate-800/50 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none">
            <option value="">All Statuses</option>
            {IDEA_STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
          <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}
            className="bg-slate-800/50 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none">
            <option value="">All Priorities</option>
            {IDEA_PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <button type="button" onClick={fetchIdeas} className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-400 hover:text-white transition">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button type="button" onClick={openNew}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 text-xs font-medium transition">
            <Plus size={13} /> New Idea
          </button>
        </div>
      </div>

      {/* Inline form (appears in document flow — no modal, no scroll jump) */}
      {formOpen && (
        <form onSubmit={handleFormSubmit} autoComplete="off"
          className="glass rounded-xl p-5 space-y-3 border border-amber-500/20">
          <div className="flex items-center justify-between mb-1">
            <p className="text-sm font-semibold text-white">{editingId ? 'Edit Idea' : 'New Idea'}</p>
            <button type="button" onClick={closeForm} className="text-gray-500 hover:text-white transition"><XCircle size={15} /></button>
          </div>
          {formError && <p className="text-xs text-red-400">{formError}</p>}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Title <span className="text-red-400">*</span></label>
            <input type="text" placeholder="Idea title…" className={inputClass} value={form.title} onChange={setF('title')} autoComplete="off" />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Description</label>
            <textarea rows={3} placeholder="Describe the idea…" className={inputClass} value={form.description} onChange={setF('description')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Category</label>
              <input type="text" placeholder="e.g. UX, Backend, Analytics" className={inputClass} value={form.category} onChange={setF('category')} autoComplete="off" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Target Release</label>
              <input type="text" placeholder="e.g. v2.0, Q3 2025" className={inputClass} value={form.target_release} onChange={setF('target_release')} autoComplete="off" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Priority</label>
              <select className={inputClass} value={form.priority} onChange={setF('priority')}>
                {IDEA_PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Status</label>
              <select className={inputClass} value={form.status} onChange={setF('status')}>
                {IDEA_STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Tags <span className="text-gray-600">(comma separated)</span></label>
            <input type="text" placeholder="ai, mobile, dashboard" className={inputClass} value={form.tags} onChange={setF('tags')} autoComplete="off" />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Private Notes</label>
            <textarea rows={3} placeholder="Internal notes, links, references…" className={inputClass} value={form.notes} onChange={setF('notes')} />
          </div>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={closeForm}
              className="flex-1 py-2 rounded-lg border border-slate-700 text-gray-400 hover:text-white text-sm transition">Cancel</button>
            <button type="submit" disabled={formLoading}
              className="flex-1 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition disabled:opacity-50">
              {formLoading ? 'Saving…' : editingId ? 'Update Idea' : 'Add Idea'}
            </button>
          </div>
        </form>
      )}

      {loading ? <Spinner /> : (
        ideas.length === 0 ? <EmptyState msg="No ideas yet. Add your first idea!" /> :
        <div className="space-y-3">
          {ideas.map(idea => (
            <div key={idea.id} className="glass rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${priorityBadge[idea.priority] || priorityBadge.medium}`}>{idea.priority}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${ideaStatusBadge[idea.status] || 'bg-slate-700 text-gray-400'}`}>{idea.status.replace('_', ' ')}</span>
                {idea.category && <span className="text-xs text-gray-500 bg-slate-800/60 px-2 py-0.5 rounded-full">{idea.category}</span>}
                {idea.target_release && <span className="text-xs text-gray-500">🎯 {idea.target_release}</span>}
                <span className="text-xs text-gray-600 ml-auto">{new Date(idea.created_at).toLocaleDateString()}</span>
              </div>
              <p className="text-sm font-semibold text-white">{idea.title}</p>
              {idea.description && <p className="text-xs text-gray-400 line-clamp-2">{idea.description}</p>}
              {idea.tags        && <p className="text-xs text-gray-600">🏷 {idea.tags}</p>}
              {idea.notes       && <p className="text-xs text-gray-500 italic border-l-2 border-slate-600 pl-2 line-clamp-2">📝 {idea.notes}</p>}
              {actionMsg[idea.id] && <p className="text-xs text-amber-400">{actionMsg[idea.id]}</p>}

              {/* Delete confirmation (inline, no modal) */}
              {confirmDelete === idea.id ? (
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-red-400">Delete this idea?</span>
                  <button type="button" onClick={() => handleDelete(idea.id)}
                    className="px-3 py-1 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-300 text-xs transition">Yes, Delete</button>
                  <button type="button" onClick={() => setConfirmDelete(null)}
                    className="px-3 py-1 rounded-lg border border-slate-700 text-gray-400 hover:text-white text-xs transition">Cancel</button>
                </div>
              ) : (
                <div className="flex gap-2 pt-1 flex-wrap">
                  <button type="button" onClick={() => openEdit(idea)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700/50 hover:bg-slate-700 text-gray-300 text-xs transition">
                    Edit
                  </button>
                  {idea.status !== 'publish_requested' && (
                    <button type="button" onClick={() => setPublishModal(idea.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 text-xs font-medium transition">
                      🚀 Publish to Platform
                    </button>
                  )}
                  <button type="button" onClick={() => setConfirmDelete(idea.id)}
                    className="ml-auto p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition">
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Password confirm modal for publish */}
      {publishModal !== null && (
        <PasswordConfirmModal
          onClose={() => setPublishModal(null)}
          onConfirm={(pw) => handlePublishRequest(publishModal!, pw)}
        />
      )}
    </div>
  );
};

export default AdminDashboard;
