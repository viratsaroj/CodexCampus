import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Building2, FolderOpen, Globe, Search,
  ChevronLeft, ChevronRight, ExternalLink, RefreshCw,
  BarChart3, GraduationCap, BookOpen, AlertCircle,
  type LucideIcon,
} from 'lucide-react';
import { api } from '../utils/api';

interface AdminTab {
  id: string;
  label: string;
  icon: LucideIcon;
}

const TABS: AdminTab[] = [
  { id: 'overview', label: 'Overview',  icon: BarChart3   },
  { id: 'colleges', label: 'Colleges',  icon: Building2   },
  { id: 'users',    label: 'Users',     icon: Users       },
  { id: 'projects', label: 'Projects',  icon: FolderOpen  },
];

// ─────────────────────────────────────────────────────────────────────────────
const AdminDashboard = () => {
  const [tab, setTab] = useState('overview');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-red-500/10">
          <Globe size={20} className="text-red-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">Super Admin Panel</h2>
          <p className="text-xs text-gray-500">Full platform access — visible only to you</p>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-slate-800/50 p-1 rounded-xl w-fit">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              tab === id ? 'bg-slate-700 text-white' : 'text-gray-400 hover:text-white'
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'overview'  && <OverviewTab />}
      {tab === 'colleges'  && <CollegesTab />}
      {tab === 'users'     && <UsersTab />}
      {tab === 'projects'  && <ProjectsTab />}
    </div>
  );
};

// ── Overview ─────────────────────────────────────────────────────────────────
interface OverviewData {
  summary: {
    total_students: number;
    total_faculty: number;
    total_projects: number;
    total_colleges: number;
    registered_domains: number;
    pending_college_requests: number;
    pending_faculty_requests: number;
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
      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Users}     color="text-cyan-400"   bg="bg-cyan-500/10"   label="Students"        value={s.total_students} />
        <StatCard icon={GraduationCap} color="text-indigo-400" bg="bg-indigo-500/10" label="Faculty"     value={s.total_faculty} />
        <StatCard icon={FolderOpen} color="text-blue-400"  bg="bg-blue-500/10"   label="Projects"        value={s.total_projects} />
        <StatCard icon={Building2}  color="text-purple-400" bg="bg-purple-500/10" label="Colleges"       value={s.total_colleges} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard icon={Globe}      color="text-emerald-400" bg="bg-emerald-500/10" label="Registered Domains" value={s.registered_domains} />
        <StatCard icon={AlertCircle} color="text-yellow-400" bg="bg-yellow-500/10"  label="Pending College Requests" value={s.pending_college_requests} />
        <StatCard icon={AlertCircle} color="text-orange-400" bg="bg-orange-500/10"  label="Pending Faculty Requests" value={s.pending_faculty_requests} />
      </div>

      <div className="glass rounded-xl p-1 text-xs text-gray-500 px-4 py-2">
        🆕 <span className="text-white font-medium">{data.recentRegistrations}</span> new registrations in the last 7 days
      </div>

      {/* Projects by status */}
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

      {/* Top colleges */}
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
interface College {
  college_name: string;
  student_count: number;
  faculty_count: number;
  project_count: number;
}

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
  id: number;
  full_name: string;
  email: string;
  role: string;
  college_name?: string;
  project_count: number;
}

const UsersTab = () => {
  const [users, setUsers]       = useState<AdminUser[]>([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [search, setSearch]     = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const LIMIT = 40;

  const fetchUsers = useCallback(() => {
    setLoading(true); setError('');
    const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (search)     p.set('search', search);
    if (roleFilter) p.set('role', roleFilter);
    api.get<{ error?: string; users: AdminUser[]; total: number }>(`/api/admin/users?${p}`)
      .then(d => { if (d.error) throw new Error(d.error); setUsers(d.users); setTotal(d.total); })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [page, search, roleFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text" placeholder="Search name or email..." value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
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
          </div>
        ))}
      </div>

      {/* Pagination */}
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
    </div>
  );
};

// ── Projects ──────────────────────────────────────────────────────────────────
interface AdminProject {
  id: number;
  title: string;
  author_name: string;
  college_name?: string;
  status?: string;
  live_link?: string;
}

const ProjectsTab = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [search, setSearch]     = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const LIMIT = 40;

  const fetchProjects = useCallback(() => {
    setLoading(true); setError('');
    const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (search)       p.set('search', search);
    if (statusFilter) p.set('status', statusFilter);
    api.get<{ error?: string; projects: AdminProject[]; total: number }>(`/api/admin/projects?${p}`)
      .then(d => { if (d.error) throw new Error(d.error); setProjects(d.projects); setTotal(d.total); })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [page, search, statusFilter]);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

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
      </div>

      {error && <ErrorBox msg={error} />}
      <p className="text-xs text-gray-500">{total} projects total</p>

      <div className="space-y-2">
        {loading ? <Spinner /> : projects.map(p => (
          <div key={p.id} onClick={() => navigate(`/project/${p.id}`)}
            className="glass rounded-xl px-4 py-3 flex flex-wrap items-center gap-3 text-sm cursor-pointer hover:border-cyan-500/30 transition group">
            <div className="flex-1 min-w-0">
              <p className="font-medium text-white truncate group-hover:text-cyan-300 transition">{p.title}</p>
              <p className="text-xs text-gray-500 truncate">{p.author_name} · {p.college_name}</p>
            </div>
            {p.status && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-gray-300 shrink-0">{p.status}</span>
            )}
            {p.live_link && (
              <a href={p.live_link} target="_blank" rel="noopener noreferrer"
                onClick={e => e.stopPropagation()} className="text-cyan-400 hover:text-cyan-300 transition shrink-0">
                <ExternalLink size={13} />
              </a>
            )}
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
    </div>
  );
};

// ── Shared sub-components ─────────────────────────────────────────────────────
interface StatCardProps {
  icon: LucideIcon;
  color: string;
  bg: string;
  label: string;
  value: number | undefined;
}

const StatCard = ({ icon: Icon, color, bg, label, value }: StatCardProps) => (
  <div className="glass rounded-xl p-4 flex items-center gap-3">
    <div className={`${bg} p-2.5 rounded-lg shrink-0`}>
      <Icon size={16} className={color} />
    </div>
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

export default AdminDashboard;
