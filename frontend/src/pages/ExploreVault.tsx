import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Bookmark, BookmarkCheck, ExternalLink, SlidersHorizontal, X, ChevronDown, ChevronUp, Users, Wrench, CheckCircle2, Bell, type LucideIcon } from 'lucide-react';
import { api, getValidToken } from '../utils/api';
import BASE_URL from '../utils/api';
import ApplyModal from '../components/ApplyModal';
import { DEPARTMENT_VALUES } from '../utils/departments';

const TECH_OPTIONS = ['React', 'Python', 'Node.js', 'MongoDB', 'PostgreSQL', 'Django', 'Flutter', 'Java', 'C++'];
const STATUS_OPTIONS = ['Handover Ready', 'Need Maintainers', 'Active FYP'];
const CURRENT_YEAR = new Date().getFullYear();
const GRAD_YEAR_OPTIONS = Array.from({ length: 4 }, (_, i) => CURRENT_YEAR + 1 + i);

type AdminPostType = 'project' | 'hq_post' | 'announcement' | 'notice' | 'problem_statement' | 'hackathon';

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
  post_type?: AdminPostType;
  acknowledged?: boolean;
  expires_at?: string | null;
}

// Post type badge config — only for superadmin-authored types
const POST_TYPE_BADGE: Record<string, { label: string; color: string; bg: string; border: string }> = {
  hq_post:           { label: '✦ CodexCampusHQ', color: 'text-cyan-300',   bg: 'bg-cyan-500/20',   border: 'border-cyan-500/30' },
  announcement:      { label: '📢 Announcement',  color: 'text-amber-300',  bg: 'bg-amber-500/20',  border: 'border-amber-500/30' },
  notice:            { label: '⚡ Notice',         color: 'text-red-300',    bg: 'bg-red-500/20',    border: 'border-red-500/30' },
  problem_statement: { label: '🧩 Problem',        color: 'text-purple-300', bg: 'bg-purple-500/20', border: 'border-purple-500/30' },
  hackathon:         { label: '🏆 Hackathon',      color: 'text-green-300',  bg: 'bg-green-500/20',  border: 'border-green-500/30' },
};

const APPLY_TYPES = new Set<AdminPostType>(['hq_post', 'problem_statement', 'hackathon']);
const ACK_TYPES   = new Set<AdminPostType>(['announcement', 'notice']);

const statusColors: Record<string, string> = {
  'Handover Ready': 'bg-emerald-500/20 text-emerald-300',
  'Need Maintainers': 'bg-yellow-500/20 text-yellow-300',
  'Active FYP': 'bg-blue-500/20 text-blue-300',
  'Active': 'bg-blue-500/20 text-blue-300',
};

const STATUS_LABELS: Record<string, string> = {
  'Need Maintainers': 'Need Improvement',
};
const statusLabel = (s: string) => STATUS_LABELS[s] ?? s;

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
  userRole: string;
}

const EmptyVaultState = ({ hasFilters, onClear, collegeName, userRole }: EmptyVaultStateProps) => {
  const isFaculty = userRole === 'faculty';

  const headline = hasFilters
    ? 'No projects match your filters'
    : collegeName
      ? isFaculty
        ? "Your students' work deserves to outlive the semester."
        : `${collegeName}'s vault is waiting for its first story.`
      : 'The vault is empty. Be the first to leave your mark.';

  const subtext = hasFilters
    ? 'Try broadening your search or removing some filters.'
    : collegeName
      ? isFaculty
        ? `No projects from ${collegeName} have been preserved yet. Share this vault with your students. When they add their work here, you will see their projects, track their progress, and watch your department's legacy grow.`
        : `Every great college is remembered by the work its students left behind. Add your project and someone from ${collegeName} will find it years from now and build something even greater.`
      : "No one has preserved a project yet. Don't let great work disappear. Add yours and inspire the next generation.";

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
      ) : isFaculty ? (
        <a href="/dashboard?tab=department"
          className="px-5 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-semibold hover:opacity-90 transition">
          Go to My Department →
        </a>
      ) : (
        <a href="/add-to-vault"
          className="px-5 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-semibold hover:opacity-90 transition">
          Preserve Your Work →
        </a>
      )}
    </div>
  );
};

// ── Contribute/Maintain Modal (local to ExploreVault) ────────────────────────
interface VaultContributeModalProps {
  projectId: number;
  projectTitle: string;
  mode: 'contribute' | 'maintain';
  onClose: () => void;
}
const VaultContributeModal = ({ projectId, projectTitle, mode, onClose }: VaultContributeModalProps) => {
  const storedUser = (() => {
    try { return JSON.parse(localStorage.getItem('user') ?? 'null') as { full_name?: string; fullName?: string; email?: string; college_name?: string } | null; }
    catch { return null; }
  })();
  const [form, setForm] = useState({
    fullName: storedUser?.fullName ?? storedUser?.full_name ?? '',
    personalEmail: storedUser?.email ?? '',
    collegeEmail: '',
    mobile: '',
    currentYear: '',
    collegeName: storedUser?.college_name ?? '',
    message: '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  // Lock background scroll and scroll to top while modal is open
  useEffect(() => {
    const scrollY = window.scrollY;
    window.scrollTo(0, 0);
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      window.scrollTo(0, scrollY);
    };
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.personalEmail.trim() || !form.mobile.trim() || !form.currentYear) {
      setError('Full name, personal email, mobile and year of study are required.'); return;
    }
    setLoading(true); setError('');
    try {
      const endpoint = mode === 'maintain'
        ? `/api/projects/${projectId}/maintain`
        : `/api/projects/${projectId}/contribute`;
      const res = await api.post<{ message?: string; error?: string }>(endpoint, {
        fullName: form.fullName.trim(), personalEmail: form.personalEmail.trim(),
        collegeEmail: form.collegeEmail.trim() || undefined, mobile: form.mobile.trim(),
        currentYear: form.currentYear, collegeName: form.collegeName.trim() || undefined,
        message: form.message.trim() || undefined, mode,
      });
      if (res.error) throw new Error(res.error);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit. Please try again.');
    } finally { setLoading(false); }
  };

  const inputClass = 'w-full bg-slate-800/50 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:ring-2 focus:ring-cyan-500 outline-none placeholder-gray-500 transition';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto py-8 px-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-lg my-auto shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              {mode === 'maintain' ? 'Apply to Maintain Project' : 'Request to Contribute'}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 truncate max-w-[260px]">{projectTitle}</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition"><X size={18} /></button>
        </div>
        {success ? (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 size={40} className="text-emerald-400 mx-auto" />
            <p className="text-white font-medium">{mode === 'maintain' ? 'Application Submitted!' : 'Request Submitted!'}</p>
            <p className="text-sm text-gray-400">We'll review your application and get back to you soon.</p>
            <button onClick={onClose} className="mt-2 px-6 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm transition">Close</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-xs rounded-lg p-2.5">{error}</div>}
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">Full Name <span className="text-red-400">*</span></label>
                <input type="text" placeholder="Your full name" className={inputClass} value={form.fullName} onChange={set('fullName')} />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Personal Email <span className="text-red-400">*</span></label>
                <input type="email" placeholder="you@gmail.com" className={inputClass} value={form.personalEmail} onChange={set('personalEmail')} />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">College Email <span className="text-gray-600">(optional)</span></label>
                <input type="email" placeholder="you@college.edu" className={inputClass} value={form.collegeEmail} onChange={set('collegeEmail')} />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Mobile <span className="text-red-400">*</span></label>
                <input type="tel" placeholder="+91XXXXXXXXXX" className={inputClass} value={form.mobile} onChange={set('mobile')} />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Year of Study <span className="text-red-400">*</span></label>
                <select className={inputClass} value={form.currentYear} onChange={set('currentYear')}>
                  <option value="">Select year</option>
                  {['1st', '2nd', '3rd', '4th', 'Final', 'Alumni'].map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">College / University</label>
                <input type="text" placeholder="Your college name" className={inputClass} value={form.collegeName} onChange={set('collegeName')} />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">
                  {mode === 'maintain' ? 'Why do you want to maintain this project?' : 'Why do you want to contribute?'}{' '}
                  <span className="text-gray-600">(optional)</span>
                </label>
                <textarea rows={3}
                  placeholder={mode === 'maintain' ? 'Describe your technical skills and availability…' : 'Tell us about your relevant experience or motivation…'}
                  className={inputClass} value={form.message} onChange={set('message')} />
              </div>
            </div>
            <button type="submit" disabled={loading}
              className={`w-full py-2.5 rounded-xl text-white font-semibold text-sm hover:opacity-90 transition disabled:opacity-50 mt-1 bg-gradient-to-r ${
                mode === 'maintain' ? 'from-yellow-500 to-orange-500' : 'from-cyan-500 to-blue-500'
              }`}>
              {loading ? 'Submitting…' : mode === 'maintain' ? 'Submit Maintainer Application' : 'Submit Contribution Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

const POST_TYPE_ORDER: Record<string, number> = {
  notice: 0, announcement: 1, hq_post: 2,
  problem_statement: 3, hackathon: 4, project: 5,
};

function applyClientFilters(raw: Project[], selectedTech: string[], selectedStatus: string[]): Project[] {
  let results = raw;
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
  return [...results].sort((a, b) => {
    const aPt = a.post_type ?? (a.is_hq_post ? 'hq_post' : 'project');
    const bPt = b.post_type ?? (b.is_hq_post ? 'hq_post' : 'project');
    return (POST_TYPE_ORDER[aPt] ?? 5) - (POST_TYPE_ORDER[bPt] ?? 5);
  });
}

const ExploreVault = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();

  // Read role/superadmin flag from localStorage (safe — role is server-enforced via JWT).
  const { userRole, isSuperAdmin } = (() => {
    try {
      const u = JSON.parse(localStorage.getItem('user') ?? 'null') as { role?: string } | null;
      return { userRole: u?.role ?? '', isSuperAdmin: u?.role === 'superadmin' };
    } catch { return { userRole: '', isSuperAdmin: false }; }
  })();

  const [search, setSearch] = useState('');
  const [selectedTech, setSelectedTech] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedCollege, setSelectedCollege] = useState('');

  const [contributeModal, setContributeModal] = useState<{ projectId: number; projectTitle: string; mode: 'contribute' | 'maintain' } | null>(null);
  const [applyModal, setApplyModal] = useState<{ postId: number; postType: 'hq_post' | 'problem_statement' | 'hackathon'; postTitle: string } | null>(null);
  const [applyModalKey, setApplyModalKey] = useState(0);
  const [ackedIds, setAckedIds] = useState<Set<number>>(() => {
    try {
      const raw = localStorage.getItem('codex_acked_ids');
      return raw ? new Set<number>(JSON.parse(raw) as number[]) : new Set<number>();
    } catch { return new Set<number>(); }
  });

  const [collegeExpanded, setCollegeExpanded] = useState(true);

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

  // ── React Query: user profile (college_name seed) ─────────────────────────
  const { data: meData } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<{ user?: { college_name?: string } }>('/api/users/me'),
    staleTime: 2 * 60_000, // profile is fresh for 2 min
  });
  const userCollege = meData?.user?.college_name ?? (() => {
    try {
      const u = JSON.parse(localStorage.getItem('user') ?? 'null') as { college_name?: string } | null;
      return u?.college_name ?? '';
    } catch { return ''; }
  })();
  // Keep localStorage in sync for pages that still read it directly
  useEffect(() => {
    if (meData?.user?.college_name) {
      try {
        const stored = JSON.parse(localStorage.getItem('user') ?? '{}') as object;
        localStorage.setItem('user', JSON.stringify({ ...stored, college_name: meData.user.college_name }));
      } catch { /* non-fatal */ }
    }
  }, [meData?.user?.college_name]);

  // ── React Query: projects list ────────────────────────────────────────────
  const projectQueryKey = ['explore-projects', search, selectedStatus[0] ?? '', selectedTech[0] ?? '', selectedDept, selectedYear, selectedCollege] as const;

  const { data: projectsData, isLoading: loading, error: projectError } = useQuery({
    queryKey: projectQueryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (selectedStatus.length === 1) params.set('status', selectedStatus[0]);
      if (selectedTech.length === 1) params.set('tech', selectedTech[0]);
      if (selectedDept) params.set('department', selectedDept);
      if (selectedYear) params.set('gradYear', selectedYear);
      if (selectedCollege) params.set('college', selectedCollege);
      const data = await api.get<{ error?: string; projects?: Project[] }>(`/api/projects?${params.toString()}`);
      if (data.error) throw new Error(data.error);
      return data.projects ?? [];
    },
    staleTime: 30_000, // treat as fresh for 30s
  });
  const error = projectError instanceof Error ? projectError.message : (projectError ? 'Failed to load projects.' : '');
  const projects = applyClientFilters(projectsData ?? [], selectedTech, selectedStatus);

  // ── React Query: saved project IDs ───────────────────────────────────────
  const { data: savedData } = useQuery({
    queryKey: ['saved-ids'],
    queryFn: () => api.get<{ projects?: { id: number }[] }>('/api/users/saved'),
    staleTime: 60_000,
  });
  const savedIds = new Set<number>((savedData?.projects ?? []).map(p => p.id));

  // ── React Query: college options (superadmin only) ────────────────────────
  const { data: collegesData } = useQuery({
    queryKey: ['admin-colleges'],
    queryFn: () => api.get<{ colleges?: { college_name: string }[] }>('/api/admin/colleges'),
    enabled: isSuperAdmin,
    staleTime: 5 * 60_000,
  });
  const collegeOptions = (collegesData?.colleges ?? [])
    .map(c => c.college_name)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  // ── Mutations ─────────────────────────────────────────────────────────────
  const saveMutation = useMutation({
    mutationFn: ({ projectId, isSaved }: { projectId: number; isSaved: boolean }) =>
      isSaved
        ? api.delete(`/api/users/saved/${projectId}`)
        : api.post(`/api/users/saved/${projectId}`, {}),
    onMutate: ({ projectId, isSaved }) => {
      // Optimistic update — flip bookmark immediately
      qc.setQueryData<{ projects?: { id: number }[] }>(['saved-ids'], old => {
        const ids = (old?.projects ?? []).map(p => p.id);
        const next = isSaved ? ids.filter(id => id !== projectId) : [...ids, projectId];
        return { projects: next.map(id => ({ id })) };
      });
    },
    onError: (_err, { projectId, isSaved }) => {
      // Roll back on failure
      qc.setQueryData<{ projects?: { id: number }[] }>(['saved-ids'], old => {
        const ids = (old?.projects ?? []).map(p => p.id);
        const rolled = isSaved ? [...ids, projectId] : ids.filter(id => id !== projectId);
        return { projects: rolled.map(id => ({ id })) };
      });
    },
  });

  const toggleSave = (projectId: number) => {
    saveMutation.mutate({ projectId, isSaved: savedIds.has(projectId) });
  };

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

  // Acknowledge a post (announcement/notice) — optimistic, persisted to localStorage
  const handleAcknowledge = async (postId: number) => {
    setAckedIds(prev => {
      const n = new Set(prev);
      n.add(postId);
      try { localStorage.setItem('codex_acked_ids', JSON.stringify([...n])); } catch { /* non-fatal */ }
      return n;
    });
    try {
      await api.post(`/api/projects/${postId}/acknowledge`, {});
    } catch {
      setAckedIds(prev => {
        const n = new Set(prev);
        n.delete(postId);
        try { localStorage.setItem('codex_acked_ids', JSON.stringify([...n])); } catch { /* non-fatal */ }
        return n;
      });
    }
  };

  // Open apply modal with a fresh key to guarantee clean mount
  const openApplyModal = (postId: number, postType: 'hq_post' | 'problem_statement' | 'hackathon', postTitle: string) => {
    setApplyModal({ postId, postType, postTitle });
    setApplyModalKey(k => k + 1);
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
              <span>{statusLabel(s)}</span>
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
          {DEPARTMENT_VALUES.map((d) => (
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

  const vaultHeading = isSuperAdmin
    ? 'Explore All Projects'
    : userCollege
      ? `${userCollege} Vault`
      : 'Explore Campus Projects';

  const vaultSubtext = isSuperAdmin
    ? 'Viewing all projects across every college on CodexCampus'
    : userCollege
      ? `Projects submitted by students at ${userCollege}`
      : 'Discover codebases, tech stacks and find projects ready to hand over';

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-3xl md:text-4xl font-bold">{vaultHeading}</h1>
        <p className="text-gray-400 mt-2 text-sm">{vaultSubtext}</p>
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
              userRole={userRole}
            />
          )}

          {!loading && !error && projects.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {projects.map((p) => {
                const pt = p.post_type ?? (p.is_hq_post ? 'hq_post' : 'project');
                const badgeCfg = pt !== 'project' ? POST_TYPE_BADGE[pt] : null;
                const isAdminPost = pt !== 'project';
                const isAckType   = ACK_TYPES.has(pt as AdminPostType);
                const isApplyType = APPLY_TYPES.has(pt as AdminPostType);
                const isAcked     = ackedIds.has(p.id) || !!p.acknowledged;
                const isExpired   = isAdminPost && !!p.expires_at && new Date(p.expires_at) <= new Date();

                return (
                  <div
                    key={p.id}
                    onClick={() => navigate(`/project/${p.id}`)}
                    className={`glass p-6 rounded-xl hover:border-cyan-500/50 transition group relative flex flex-col cursor-pointer ${isAdminPost ? 'border-cyan-500/20' : ''} ${isExpired ? 'opacity-60' : ''}`}
                  >
                    {/* Type badge row */}
                    <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                      {badgeCfg && (
                        <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${badgeCfg.bg} ${badgeCfg.color} border ${badgeCfg.border}`}>
                          {badgeCfg.label}
                        </span>
                      )}
                      {isExpired && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-700/80 text-gray-400 border border-slate-600/50">
                          🗄 Archived
                        </span>
                      )}
                      {p.is_group_project && !isAdminPost && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25">
                          👥 Group Project
                        </span>
                      )}
                    </div>

                    <div className="flex justify-between items-start mb-1">
                      <h3 className="text-base font-bold group-hover:text-cyan-300 transition leading-tight pr-8">{p.title}</h3>
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleSave(p.id); }}
                        className="absolute top-4 right-4 text-gray-500 hover:text-cyan-400 transition"
                        title={savedIds.has(p.id) ? 'Unsave' : 'Save'}
                      >
                        {savedIds.has(p.id) ? <BookmarkCheck size={18} className="text-cyan-400" /> : <Bookmark size={18} />}
                      </button>
                    </div>

                    {!isAdminPost && (
                      <p className="text-xs text-gray-400 mb-3">
                        by {p.author_name}
                        {p.college_name ? ` · ${p.college_name}` : ''}
                        {p.author_branch ? ` · ${p.author_branch}` : ''}
                      </p>
                    )}
                    {isAdminPost && <div className="mb-2" />}

                    <p className="text-gray-300 text-sm line-clamp-3 flex-1">{p.description}</p>

                    {/* Conditional extra fields — only render if value is non-empty */}
                    {isAdminPost && (
                      <div className="mt-3 space-y-1 text-xs">
                        {p.skills_required?.trim() && <p className="text-gray-400"><span className="text-gray-500">Skills:</span> {p.skills_required}</p>}
                        {p.roles_needed?.trim()    && <p className="text-gray-400"><span className="text-gray-500">Roles:</span> {p.roles_needed}</p>}
                        {p.stipend_amount?.trim()  && <p className="text-emerald-400 font-medium"><span className="text-gray-500">Stipend:</span> {p.stipend_amount}</p>}
                        {p.duration?.trim()        && <p className="text-gray-400"><span className="text-gray-500">Duration:</span> {p.duration}</p>}
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2 items-center">
                      {!isAdminPost && p.tech_stacks && p.tech_stacks.filter(Boolean).slice(0, 4).map((t) => (
                        <span key={t} className="bg-slate-700 px-2 py-1 rounded text-xs">{t}</span>
                      ))}
                      {p.status && !isAdminPost && (
                        <span className={`ml-auto text-xs px-2 py-1 rounded-full font-medium ${statusColors[p.status] ?? 'bg-slate-600/30 text-gray-300'}`}>
                          {statusLabel(p.status)}
                        </span>
                      )}
                    </div>

                    {p.live_link?.trim() && (
                      <a
                        href={p.live_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="mt-3 flex items-center space-x-1 text-xs text-cyan-400 hover:underline"
                      >
                        <ExternalLink size={12} />
                        <span>{pt === 'hackathon' ? 'Register Now' : 'View Project'}</span>
                      </a>
                    )}
                    {p.doc_url && (
                      <a
                        href="#"
                        className="mt-1 flex items-center space-x-1 text-xs text-blue-400 hover:underline"
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const token = getValidToken();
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

                    {/* CTA buttons — vary per post type */}
                    {isApplyType && !isSuperAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openApplyModal(p.id, pt as 'hq_post' | 'problem_statement' | 'hackathon', p.title);
                        }}
                        className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-medium hover:from-cyan-500/30 hover:to-blue-500/30 transition"
                      >
                        <Users size={12} /> Apply Now
                      </button>
                    )}

                    {isAckType && !isSuperAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isAcked) handleAcknowledge(p.id);
                        }}
                        className={`mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                          isAcked
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 cursor-default'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                        }`}
                      >
                        <Bell size={12} />
                        {isAcked ? '✓ Read' : 'Acknowledge'}
                      </button>
                    )}

                    {/* Legacy contribute/maintain buttons for older hq_post / project flow */}
                    {pt === 'project' && p.is_hq_post && p.is_problem_stmt && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setContributeModal({ projectId: p.id, projectTitle: p.title, mode: 'contribute' }); }}
                        className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-medium hover:from-cyan-500/30 hover:to-blue-500/30 transition"
                      >
                        <Users size={12} /> Request to Contribute
                      </button>
                    )}
                    {pt === 'project' && p.is_hq_post && p.status === 'Need Maintainers' && !p.is_problem_stmt && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setContributeModal({ projectId: p.id, projectTitle: p.title, mode: 'maintain' }); }}
                        className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/30 text-yellow-300 text-xs font-medium hover:from-yellow-500/30 hover:to-orange-500/30 transition"
                      >
                        <Wrench size={12} /> Apply to Maintain
                      </button>
                    )}

                    <p className="mt-3 text-xs text-gray-600 group-hover:text-gray-500 transition">
                      Click to view full details →
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Contribute / Maintain modal (legacy project flow) */}
      {contributeModal && (
        <VaultContributeModal
          projectId={contributeModal.projectId}
          projectTitle={contributeModal.projectTitle}
          mode={contributeModal.mode}
          onClose={() => setContributeModal(null)}
        />
      )}

      {/* Apply Now modal (new superadmin post types) */}
      {applyModal && (
        <ApplyModal
          key={applyModalKey}
          postId={applyModal.postId}
          postType={applyModal.postType}
          postTitle={applyModal.postTitle}
          onClose={() => setApplyModal(null)}
        />
      )}
    </div>
  );
};

export default ExploreVault;
