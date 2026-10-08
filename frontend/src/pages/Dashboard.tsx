import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  User, Mail, Phone, GraduationCap, Building2, GitBranch,
  Calendar, FolderOpen, Bookmark, ChevronRight, ExternalLink,
  Edit2, X, Send, CheckCircle, LogOut, Save, Plus, Trash2, BarChart3, KeyRound, Globe,
  History, Clock, Download, RefreshCw, ChevronDown, ChevronUp,
  type LucideIcon,
} from 'lucide-react';
import { api } from '../utils/api';
import BASE_URL from '../utils/api';
import FacultyDashboard from './FacultyDashboard';
import AdminDashboard from './AdminDashboard';

// ── Mobile regex (matches backend) ────────────────────────────────────────────
const MOBILE_REGEX = /^(\+\d{1,3})?[6-9]\d{9}$/;

// ── Types ─────────────────────────────────────────────────────────────────────
interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  mobile?: string;
  role: string;
  college_name?: string;
  course?: string;
  branch?: string;
  grad_year?: number;
}

interface Project {
  id: number;
  title: string;
  description?: string;
  status?: string;
  live_link?: string;
  doc_url?: string;
  tech_stacks?: string[];
  lead_author_id?: number;
}

interface EditableProject {
  id: number;
  title: string;
  description: string;
  status: string;
  live_link: string;
  tech_stacks: string[];
}

// ── Archived marks (Marks History) types ──────────────────────────────────────
interface ArchivedMark {
  project_id: number;
  title: string;
  is_group_project: boolean;
  author_name: string;
  author_email: string;
  author_branch: string;
  author_grad_year: number;
  marks: number;
  max_marks: number;
  remarks: string | null;
  updated_at: string;
  tech_stacks: string[] | null;
}

interface ArchivedGroup {
  id: number;
  name: string;
  code: string;
  branch: string;
  grad_year: number;
  created_at: string;
  deleted_at: string;
  marked_count: number;
  marks: ArchivedMark[];
}

const exportArchivedExcel = (group: ArchivedGroup, college: string) => {
  const headers = [
    'Title', 'Type', 'Author / Team Lead', 'Author Email',
    'Branch', 'Grad Year', 'Tech Stacks',
    'Marks', 'Max Marks', '% Score', 'Remarks', 'Marked On',
  ];
  const rows = group.marks.map(m => {
    const pct = m.max_marks ? `${Math.round((m.marks / m.max_marks) * 100)}%` : '';
    return [
      m.title || '',
      m.is_group_project ? 'Group' : 'Individual',
      m.author_name || '',
      m.author_email || '',
      m.author_branch || '',
      m.author_grad_year ?? '',
      (m.tech_stacks || []).filter(Boolean).join(', '),
      m.marks,
      m.max_marks,
      pct,
      m.remarks || '',
      m.updated_at ? new Date(m.updated_at).toLocaleDateString() : '',
    ];
  });
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = headers.map(h => ({ wch: Math.max(h.length + 4, 16) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Marks');
  XLSX.writeFile(wb, `${college}-${group.branch}-Batch${group.grad_year}-${group.name}-marks.xlsx`);
};

// ── Sub-components ─────────────────────────────────────────────────────────────

interface EmptyStateProps {
  icon: LucideIcon;
  color: string;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  ctaHref?: string;
}

const EmptyState = ({ icon: Icon, color, title, subtitle, ctaLabel, ctaHref }: EmptyStateProps) => (
  <div className="glass rounded-2xl p-10 text-center flex flex-col items-center gap-3">
    <div className={`${color} opacity-30 mb-1`}>
      <Icon size={56} strokeWidth={1} />
    </div>
    <p className="text-white font-semibold text-base">{title}</p>
    <p className="text-gray-500 text-sm max-w-xs">{subtitle}</p>
    {ctaLabel && ctaHref && (
      <a href={ctaHref}
        className="mt-2 inline-block px-5 py-2 rounded-lg bg-cyan-500/20 text-cyan-300 text-sm font-medium hover:bg-cyan-500/30 transition">
        {ctaLabel}
      </a>
    )}
  </div>
);

const STATUS_OPTIONS = ['Handover Ready', 'Need Maintainers', 'Active FYP'];

interface ProjectCardProps {
  project: Project;
  onEdit?: () => void;
}

const ProjectCard = ({ project: p, onEdit }: ProjectCardProps) => {
  const nav = useNavigate();
  return (
    <div
      onClick={() => nav(`/project/${p.id}`)}
      className="glass rounded-xl p-5 cursor-pointer hover:border-cyan-500/40 transition group"
    >
      <div className="flex justify-between items-start gap-2">
        <h4 className="font-semibold text-base leading-tight flex-1 group-hover:text-cyan-300 transition">{p.title}</h4>
        <div className="flex items-center gap-2 flex-shrink-0">
          {p.status && (
            <span className="text-xs px-2 py-1 rounded-full bg-slate-700 text-gray-300">{p.status}</span>
          )}
          {onEdit && (
            <button
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
              title="Edit project"
              className="text-gray-500 hover:text-cyan-400 transition p-1 rounded-lg hover:bg-slate-700/50"
            >
              <Edit2 size={13} />
            </button>
          )}
        </div>
      </div>
      <p className="text-sm text-gray-400 mt-1 line-clamp-2">{p.description}</p>
      <div className="flex flex-wrap gap-2 mt-3">
        {p.tech_stacks && p.tech_stacks.filter(Boolean).slice(0, 4).map((t) => (
          <span key={t} className="bg-slate-700 px-2 py-1 rounded text-xs">{t}</span>
        ))}
      </div>
      {p.live_link && (
        <a href={p.live_link} target="_blank" rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="mt-2 flex items-center space-x-1 text-xs text-cyan-400 hover:underline">
          <ExternalLink size={11} /><span>View</span>
        </a>
      )}
      {p.doc_url && (
        <a href="#" className="mt-1 flex items-center space-x-1 text-xs text-blue-400 hover:underline"
          onClick={async (e) => {
            e.preventDefault(); e.stopPropagation();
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
    </div>
  );
};

// ── Project Edit Modal ────────────────────────────────────────────────────────
interface ProjectEditModalProps {
  project: EditableProject;
  loading: boolean;
  error: string;
  onChange: (updated: EditableProject) => void;
  onClose: () => void;
  onSave: () => void;
}

const ProjectEditModal = ({ project, loading, error, onChange, onClose, onSave }: ProjectEditModalProps) => {
  const [newTech, setNewTech] = useState('');

  useEffect(() => {
    const scrollY = window.scrollY;
    window.scrollTo(0, 0);
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      window.scrollTo(0, scrollY);
    };
  }, []);

  const addTech = () => {
    const t = newTech.trim();
    if (!t) return;
    if (!project.tech_stacks.includes(t)) {
      onChange({ ...project, tech_stacks: [...project.tech_stacks, t] });
    }
    setNewTech('');
  };

  const removeTech = (t: string) => onChange({
    ...project,
    tech_stacks: project.tech_stacks.filter((x) => x !== t),
  });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 py-6" onClick={onClose}>
      <div
        className="glass bg-slate-900/95 w-full max-w-lg rounded-2xl relative max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky header so X button is always visible */}
        <div className="flex items-start justify-between px-8 pt-8 pb-4 shrink-0">
          <div>
            <h3 className="text-xl font-bold mb-1">Edit Project</h3>
            <p className="text-gray-400 text-xs">Update your project details. Only you (the lead author) can edit this.</p>
          </div>
          <button type="button" onClick={(e) => { e.stopPropagation(); onClose(); }} className="text-gray-400 hover:text-white transition ml-4 shrink-0 mt-0.5">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-8 pb-8">

        {error && <p className="text-red-400 text-sm bg-red-500/10 p-2 rounded mb-4">{error}</p>}

        <div className="space-y-4">
          {/* Title */}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Project Title</label>
            <input
              type="text"
              value={project.title}
              onChange={(e) => onChange({ ...project, title: e.target.value })}
              className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Description</label>
            <textarea
              rows={3}
              value={project.description}
              onChange={(e) => onChange({ ...project, description: e.target.value })}
              className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm resize-none"
            />
          </div>

          {/* Status */}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Status</label>
            <select
              value={project.status}
              onChange={(e) => onChange({ ...project, status: e.target.value })}
              className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
            >
              <option value="">— Select Status —</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Live Link */}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Live / Repo Link</label>
            <input
              type="url"
              value={project.live_link}
              onChange={(e) => onChange({ ...project, live_link: e.target.value })}
              onClick={(e) => e.stopPropagation()}
              placeholder="https://github.com/..."
              className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
            />
          </div>

          {/* Tech Stacks */}
          <div>
            <label className="text-xs text-gray-400 mb-2 block">Tech Stack</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {project.tech_stacks.map((t) => (
                <span key={t} className="flex items-center gap-1 bg-slate-700 px-2 py-1 rounded text-xs">
                  {t}
                  <button type="button" onClick={(e) => { e.stopPropagation(); removeTech(t); }} className="text-gray-400 hover:text-red-400 transition ml-1">
                    <Trash2 size={10} />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTech}
                onChange={(e) => setNewTech(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTech(); } }}
                placeholder="Add technology..."
                className="flex-1 bg-slate-800/60 border border-slate-700 rounded-lg p-2.5 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
              />
              <button
                type="button"
                onClick={addTech}
                className="px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 transition text-sm flex items-center gap-1"
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>
        </div>

        <button
          onClick={onSave}
          disabled={loading}
          className="w-full mt-6 py-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <Save size={15} />
          {loading ? 'Saving...' : 'Save Changes'}
        </button>
        </div>
      </div>
    </div>
  );
};

const ProjectSkeleton = () => (
  <div className="space-y-4">
    {[1, 2].map((i) => (
      <div key={i} className="glass rounded-xl p-5 animate-pulse">
        <div className="h-4 bg-slate-700 rounded w-2/3 mb-3"></div>
        <div className="h-3 bg-slate-700/60 rounded w-full mb-2"></div>
        <div className="h-3 bg-slate-700/60 rounded w-3/4"></div>
      </div>
    ))}
  </div>
);

interface InfoRowProps {
  icon: LucideIcon;
  label: string;
  value?: string | number | null;
  onEdit?: () => void;
}

const InfoRow = ({ icon: Icon, label, value, onEdit }: InfoRowProps) => (
  <div className="flex items-start space-x-3 py-2 border-b border-slate-700/40 last:border-0">
    <div className="mt-0.5 flex-shrink-0">
      <Icon size={15} className="text-gray-400" />
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-xs text-gray-500 mb-0.5">{label}</p>
      <p className="text-sm font-medium text-white break-all">{value ?? <span className="text-gray-600 italic">Not provided</span>}</p>
    </div>
    {onEdit && (
      <button onClick={onEdit} title={`Edit ${label}`}
        className="flex-shrink-0 text-gray-500 hover:text-cyan-400 transition mt-0.5">
        <Edit2 size={13} />
      </button>
    )}
  </div>
);

// ── Main Dashboard ─────────────────────────────────────────────────────────────
const Dashboard = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const _defaultTab = (t: string | null) => t ?? 'profile';
  const tabParam = _defaultTab(searchParams.get('tab'));
  const [activeTab, setActiveTab] = useState(tabParam);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
    window.location.reload();
  };

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  const [handovers, setHandovers] = useState<Project[]>([]);
  const [saved, setSaved] = useState<Project[]>([]);
  const [loadingHandovers, setLoadingHandovers] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);

  // ── Marks History (faculty only) ──────────────────────────────────────────
  const [archivedGroups, setArchivedGroups]       = useState<ArchivedGroup[]>([]);
  const [archivedLoading, setArchivedLoading]     = useState(false);
  const [showArchivedPanel, setShowArchivedPanel] = useState(false);
  const [expandedArchiveId, setExpandedArchiveId] = useState<number | null>(null);

  const [editingProject, setEditingProject] = useState<EditableProject | null>(null);
  const [projEditLoading, setProjEditLoading] = useState(false);
  const [projEditError, setProjEditError] = useState('');


  const [editField, setEditField] = useState<'mobile' | 'email' | null>(null);

  const [showChangePwd, setShowChangePwd] = useState(false);
  const [pwdOtp, setPwdOtp] = useState('');
  const [pwdOtpSent, setPwdOtpSent] = useState(false);
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [editValue, setEditValue] = useState('');
  const [editOtp, setEditOtp] = useState('');
  const [editOtpSent, setEditOtpSent] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');

  // On mount: fetch profile
  useEffect(() => {
    setProfileLoading(true);
    api.get<{ user?: UserProfile }>('/api/users/me')
      .then((d) => {
        if (d.user) {
          setProfile(d.user);
          const stored = (() => { try { return JSON.parse(localStorage.getItem('user') ?? '{}') as object; } catch { return {}; } })();
          localStorage.setItem('user', JSON.stringify({ ...stored, ...d.user, fullName: d.user.full_name }));
        }
      })
      .catch(() => {})
      .finally(() => setProfileLoading(false));
  }, []);

  useEffect(() => {
    setActiveTab(_defaultTab(searchParams.get('tab')));
  }, [searchParams]);

  const refreshHandovers = () => {
    setLoadingHandovers(true);
    api.get<{ projects?: Project[] }>('/api/projects/me')
      .then((d) => setHandovers(d.projects ?? []))
      .catch(() => {})
      .finally(() => setLoadingHandovers(false));
  };

  const fetchArchivedGroups = useCallback(async () => {
    setArchivedLoading(true);
    try {
      const data = await api.get<{ groups?: ArchivedGroup[] }>('/api/evaluations/groups/archived');
      setArchivedGroups(data.groups ?? []);
    } catch {
      // silently — panel shows empty state
    } finally {
      setArchivedLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'handovers') {
      refreshHandovers();
    }
    if (activeTab === 'saved') {
      setLoadingSaved(true);
      api.get<{ projects?: Project[] }>('/api/users/saved')
        .then((d) => setSaved(d.projects ?? []))
        .catch(() => {})
        .finally(() => setLoadingSaved(false));
    }
  }, [activeTab]);

  const handleTab = (tab: string) => {
    setActiveTab(tab);
    setSearchParams(tab === 'profile' ? {} : { tab });
  };

  const displayName = profile?.full_name ?? '';
  const initials = displayName
    ? displayName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const isFaculty     = profile?.role === 'faculty';
  const isSuperAdmin  = profile?.role === 'superadmin';

  interface TabDef {
    id: string;
    label: string;
    icon: LucideIcon;
    color: string;
  }

  const tabs: TabDef[] = [
    { id: 'profile',   label: 'Profile Overview',        icon: User,        color: 'text-cyan-400'   },
    ...(!isFaculty && !isSuperAdmin
      ? [{ id: 'handovers', label: 'Handed Over Projects', icon: FolderOpen, color: 'text-blue-400' } as TabDef]
      : []
    ),
    { id: 'saved',     label: 'Saved Projects',           icon: Bookmark,    color: 'text-purple-400' },
    ...(isSuperAdmin
      ? [{ id: 'admin', label: 'Admin Panel', icon: Globe, color: 'text-red-400' } as TabDef]
      : []
    ),
  ];

  // ── Change password handlers ─────────────────────────────────────────────────
  const handleSendPwdOtp = async () => {
    if (!profile?.email) return;
    setPwdLoading(true); setPwdError('');
    try {
      const res = await fetch(`${BASE_URL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: profile.email }),
      });
      const data = await res.json() as { error?: string };
      if (!res.ok) throw new Error(data.error);
      setPwdOtpSent(true);
    } catch (err) { setPwdError(err instanceof Error ? err.message : 'Failed to send OTP'); }
    finally { setPwdLoading(false); }
  };

  const handleConfirmPwd = async () => {
    if (!pwdOtp) { setPwdError('Enter the OTP sent to your email'); return; }
    if (!newPwd || newPwd.length < 6) { setPwdError('Password must be at least 6 characters'); return; }
    if (newPwd !== confirmPwd) { setPwdError('Passwords do not match'); return; }
    if (!profile?.email) return;
    setPwdLoading(true); setPwdError('');
    try {
      const res = await fetch(`${BASE_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: profile.email, otp: pwdOtp, newPassword: newPwd }),
      });
      const data = await res.json() as { error?: string };
      if (!res.ok) throw new Error(data.error);
      setPwdSuccess('Password changed successfully!');
      setTimeout(() => {
        setShowChangePwd(false);
        setPwdOtp(''); setPwdOtpSent(false);
        setNewPwd(''); setConfirmPwd('');
        setPwdSuccess(''); setPwdError('');
      }, 1800);
    } catch (err) { setPwdError(err instanceof Error ? err.message : 'Failed to change password'); }
    finally { setPwdLoading(false); }
  };

  // ── Edit handlers ────────────────────────────────────────────────────────────
  const openEdit = (field: 'mobile' | 'email') => {
    setEditField(field);
    setEditValue(field === 'mobile' ? (profile?.mobile ?? '') : (profile?.email ?? ''));
    setEditOtp('');
    setEditOtpSent(false);
    setEditError('');
    setEditSuccess('');
  };

  const closeEdit = () => {
    setEditField(null);
    setEditValue('');
    setEditOtp('');
    setEditOtpSent(false);
    setEditError('');
    setEditSuccess('');
    setEditLoading(false);
  };

  const handleSendEditOtp = async () => {
    if (!profile?.email) return;
    if (editField === 'mobile') {
      const norm = editValue.replace(/[\s\-()]/g, '');
      if (!MOBILE_REGEX.test(norm)) {
        setEditError('Enter a valid 10-digit mobile (e.g. +919876543210 or 9876543210)');
        return;
      }
    }
    setEditLoading(true);
    setEditError('');
    try {
      const res = await fetch(`${BASE_URL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: profile.email }),
      });
      const data = await res.json() as { error?: string };
      if (!res.ok) throw new Error(data.error);
      setEditOtpSent(true);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setEditLoading(false);
    }
  };

  const handleConfirmEdit = async () => {
    if (!editOtp) { setEditError('Enter the OTP sent to your email'); return; }
    setEditLoading(true);
    setEditError('');
    try {
      const data = await api.put<{ error?: string; message?: string }>('/api/users/me', { field: editField, value: editValue.trim(), otp: editOtp });
      if (data.error) throw new Error(data.error);
      setEditSuccess(data.message ?? 'Updated successfully');
      const fresh = await api.get<{ user?: UserProfile }>('/api/users/me');
      if (fresh.user) {
        setProfile(fresh.user);
        const stored = (() => { try { return JSON.parse(localStorage.getItem('user') ?? '{}') as object; } catch { return {}; } })();
        localStorage.setItem('user', JSON.stringify({ ...stored, ...fresh.user, fullName: fresh.user.full_name }));
      }
      setTimeout(closeEdit, 1500);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setEditLoading(false);
    }
  };

  if (profileLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 animate-pulse">
        <div className="h-10 bg-slate-800 rounded w-1/3"></div>
        <div className="h-48 bg-slate-800 rounded-2xl"></div>
      </div>
    );
  }

  // Faculty viewing Department Projects — render full-width, no sidebar
  if (isFaculty && activeTab === 'department') {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Department banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-900 to-blue-900 p-8 border border-indigo-700/50">
          <div className="relative z-10">
            <p className="text-indigo-300 text-sm font-semibold uppercase tracking-widest mb-2">Department Projects</p>
            <h2 className="text-3xl font-extrabold text-white leading-tight">
              {profile?.college_name ?? 'Your Institution'}
            </h2>
            {profile?.branch && (
              <p className="text-blue-200 mt-1.5 text-xl font-semibold">
                {profile.branch} Department
              </p>
            )}
          </div>
          {/* Decorative blob */}
          <div className="absolute -right-20 -top-20 opacity-10 pointer-events-none">
            <svg width="400" height="400" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
              <path fill="#ffffff" d="M44.7,-76.4C58.8,-69.2,71.8,-59.1,81.4,-46.3C91,-33.5,97.2,-18,97,-2.6C96.8,12.8,90.2,28.1,80.7,41.2C71.2,54.3,58.8,65.2,44.5,73.1C30.2,81,15.1,85.9,-0.3,86.4C-15.7,86.9,-31.4,83.1,-45.3,75.1C-59.2,67.1,-71.3,54.9,-79.8,40.6C-88.3,26.3,-93.2,9.9,-91.3,-5.7C-89.4,-21.3,-80.7,-36,-70.5,-47.9C-60.3,-59.8,-48.6,-68.9,-35.3,-75.6C-22,-82.3,-7.1,-86.6,7,-98.6C21.1,-110.6,30.6,-83.6,44.7,-76.4Z" transform="translate(100 100)" />
            </svg>
          </div>
        </div>
        <FacultyDashboard profile={profile} />
      </div>
    );
  }

  // Superadmin viewing Admin Panel — full-width
  if (isSuperAdmin && activeTab === 'admin') {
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
        <AdminDashboard />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto">

      {/* Faculty Banner — shown on profile/saved tabs */}
      {profile?.role === 'faculty' && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-900 to-indigo-900 p-8 border border-blue-700/50">
          <div className="relative z-10">
            <p className="text-blue-300 text-sm font-semibold uppercase tracking-widest mb-1">Faculty Admin</p>
            <h2 className="text-3xl font-extrabold text-white">{profile?.college_name ?? 'Your Institution'}</h2>
            {profile?.branch && <p className="text-blue-200 mt-1 text-lg">{profile.branch} Department</p>}
          </div>
          <div className="absolute -right-20 -top-20 opacity-10 pointer-events-none">
            <svg width="400" height="400" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
              <path fill="#ffffff" d="M44.7,-76.4C58.8,-69.2,71.8,-59.1,81.4,-46.3C91,-33.5,97.2,-18,97,-2.6C96.8,12.8,90.2,28.1,80.7,41.2C71.2,54.3,58.8,65.2,44.5,73.1C30.2,81,15.1,85.9,-0.3,86.4C-15.7,86.9,-31.4,83.1,-45.3,75.1C-59.2,67.1,-71.3,54.9,-79.8,40.6C-88.3,26.3,-93.2,9.9,-91.3,-5.7C-89.4,-21.3,-80.7,-36,-70.5,-47.9C-60.3,-59.8,-48.6,-68.9,-35.3,-75.6C-22,-82.3,-7.1,-86.6,7,-98.6C21.1,-110.6,30.6,-83.6,44.7,-76.4Z" transform="translate(100 100)" />
            </svg>
          </div>
        </div>
      )}

      <div className="isolate flex flex-col md:flex-row gap-8">
        {/* Sidebar */}
        <div className="w-full md:w-64 flex-shrink-0">
          <div className="glass p-6 rounded-2xl flex flex-col items-center text-center bg-slate-900/60">
            <button
              onClick={() => handleTab('profile')}
              className="w-20 h-20 bg-gradient-to-tr from-cyan-400 to-blue-500 rounded-full flex items-center justify-center text-2xl font-bold text-white mb-3 shadow-lg shadow-cyan-500/20 hover:opacity-90 transition cursor-pointer"
              title="Go to Profile"
            >
              {initials}
            </button>
            <h2 className="text-lg font-bold leading-tight">{displayName || 'Unknown User'}</h2>
            <p className="text-cyan-400 text-xs mt-1 capitalize">{profile?.role === 'faculty' ? 'Faculty Admin' : 'Student'}</p>
            {profile?.college_name && <p className="text-gray-400 text-xs mt-1">{profile.college_name}</p>}
          </div>

          <div className="mt-4 glass rounded-2xl overflow-hidden bg-slate-900/60">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTab(tab.id)}
                  className={`w-full flex items-center space-x-3 px-4 py-3 text-sm text-left transition ${
                    active ? 'bg-white/10 font-semibold' : 'hover:bg-white/5'
                  }`}
                >
                  <Icon size={15} className={tab.color} />
                  <span className="flex-1">{tab.label}</span>
                  {active && <ChevronRight size={14} className="text-gray-400" />}
                </button>
              );
            })}
          </div>

          {/* Logout — below tabs */}
          <div className="mt-3 pt-3 border-t border-slate-700/50">
            <button
              onClick={handleLogout}
              className="w-full flex items-center space-x-3 px-4 py-3 text-sm text-red-400 hover:bg-red-500/10 rounded-xl transition"
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 min-w-0">

          {/* ── Profile Overview ── */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold">Profile Overview</h3>

              <div className="glass rounded-2xl p-6 space-y-2">
                <InfoRow icon={User} label="Full Name" value={profile?.full_name} />
                <InfoRow
                  icon={Mail} label="College Email" value={profile?.email}
                  onEdit={() => openEdit('email')}
                />
                <InfoRow
                  icon={Phone} label="Mobile Number" value={profile?.mobile}
                  onEdit={() => openEdit('mobile')}
                />
                {profile?.role === 'student' && (
                  <>
                    <InfoRow icon={Building2} label="College Name" value={profile?.college_name} />
                    <InfoRow icon={GraduationCap} label="Course" value={profile?.course} />
                    <InfoRow icon={GitBranch} label="Branch / Department" value={profile?.branch} />
                    <InfoRow icon={Calendar} label="Graduation Year" value={profile?.grad_year} />
                  </>
                )}
                {profile?.role === 'faculty' && (
                  <>
                    <InfoRow icon={Building2} label="Institution" value={profile?.college_name} />
                    <InfoRow icon={GitBranch} label="Department" value={profile?.branch} />
                  </>
                )}
              </div>

              {/* ── Change Password card ── */}
              <div className="glass rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <KeyRound size={15} className="text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500 mb-0.5">Password</p>
                      <p className="text-sm font-medium text-white">••••••••</p>
                    </div>
                  </div>
                  <button
                    onClick={() => { setShowChangePwd(v => !v); setPwdError(''); setPwdOtpSent(false); setPwdOtp(''); setNewPwd(''); setConfirmPwd(''); setPwdSuccess(''); }}
                    className="text-gray-500 hover:text-cyan-400 transition"
                    title="Change password"
                  >
                    <Edit2 size={13} />
                  </button>
                </div>

                {showChangePwd && (
                  <div className="mt-4 space-y-3">
                    {pwdSuccess ? (
                      <div className="flex items-center gap-2 text-emerald-400 text-sm">
                        <CheckCircle size={16} /> {pwdSuccess}
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-gray-400">An OTP will be sent to <span className="text-white">{profile?.email}</span> to verify this change.</p>
                        {pwdError && <p className="text-red-400 text-xs bg-red-500/10 p-2 rounded">{pwdError}</p>}
                        {!pwdOtpSent ? (
                          <button onClick={handleSendPwdOtp} disabled={pwdLoading}
                            className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-600 font-semibold text-sm transition disabled:opacity-50 flex items-center justify-center gap-2">
                            <Send size={13} /> {pwdLoading ? 'Sending OTP...' : 'Send OTP to Email'}
                          </button>
                        ) : (
                          <>
                            <input type="text" placeholder="Enter 6-digit OTP" value={pwdOtp} onChange={(e) => setPwdOtp(e.target.value)} maxLength={6}
                              className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm" />
                            <input type="password" placeholder="New Password (min 6 chars)" value={newPwd} onChange={(e) => setNewPwd(e.target.value)}
                              className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm" />
                            <input type="password" placeholder="Confirm New Password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)}
                              className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm" />
                            <button onClick={handleConfirmPwd} disabled={pwdLoading}
                              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold text-sm hover:opacity-90 transition disabled:opacity-50">
                              {pwdLoading ? 'Changing...' : 'Change Password'}
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Handed Over Projects (student only) ── */}
          {activeTab === 'handovers' && !isFaculty && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold">Handed Over Projects</h3>
              {loadingHandovers && <ProjectSkeleton />}
              {!loadingHandovers && handovers.length === 0 && (
                <EmptyState
                  icon={FolderOpen}
                  color="text-blue-400"
                  title="No handed over projects yet"
                  subtitle="Projects you add to the vault will appear here. Be the first to preserve a codebase!"
                  ctaLabel="Add to Vault →"
                  ctaHref="/add-to-vault"
                />
              )}
              {!loadingHandovers && handovers.length > 0 && (
                <div className="space-y-4">
                  {handovers.map((p) => (
                    <ProjectCard
                      key={p.id}
                      project={p}
                      onEdit={p.lead_author_id === profile?.id ? () => {
                        setProjEditError('');
                        setEditingProject({
                          id: p.id,
                          title: p.title ?? '',
                          description: p.description ?? '',
                          status: p.status ?? '',
                          live_link: p.live_link ?? '',
                          tech_stacks: (p.tech_stacks ?? []).filter(Boolean),
                        });
                      } : undefined}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Saved Projects ── */}
          {activeTab === 'saved' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold">Saved Projects</h3>
              {loadingSaved && <ProjectSkeleton />}
              {!loadingSaved && saved.length === 0 && (
                <EmptyState
                  icon={Bookmark}
                  color="text-purple-400"
                  title="Nothing saved yet"
                  subtitle="Bookmark projects from the Explore Vault and they will appear here for quick reference."
                  ctaLabel="Explore Vault →"
                  ctaHref="/explore"
                />
              )}
              {!loadingSaved && saved.length > 0 && (
                <div className="space-y-4">
                  {saved.map((p) => <ProjectCard key={p.id} project={p} />)}
                </div>
              )}

              {/* ── Marks History (faculty only) ── */}
              {isFaculty && (
                <div className="glass rounded-xl overflow-hidden">
                  <button
                    onClick={() => {
                      if (!showArchivedPanel && archivedGroups.length === 0 && !archivedLoading) {
                        fetchArchivedGroups();
                      }
                      setShowArchivedPanel(v => !v);
                    }}
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800/40 transition"
                  >
                    <div className="flex items-center gap-2">
                      <History size={13} className="text-amber-400" />
                      <span className="text-xs font-semibold text-gray-300">Marks History</span>
                      <span className="text-xs text-gray-500">(deleted groups)</span>
                    </div>
                    {showArchivedPanel ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
                  </button>

                  {showArchivedPanel && (
                    <div className="border-t border-slate-700/50 px-3 pb-3 pt-2 space-y-2">

                      {/* Loading state */}
                      {archivedLoading && (
                        <div className="flex items-center gap-2 py-3 justify-center">
                          <RefreshCw size={13} className="animate-spin text-gray-500" />
                          <span className="text-xs text-gray-500">Loading history…</span>
                        </div>
                      )}

                      {/* Empty state */}
                      {!archivedLoading && archivedGroups.length === 0 && (
                        <p className="text-xs text-gray-500 text-center py-4">
                          No deleted groups yet. When you delete an evaluation group its marks are archived here.
                        </p>
                      )}

                      {/* Archived group rows */}
                      {!archivedLoading && archivedGroups.map(ag => (
                        <div
                          key={ag.id}
                          className="rounded-lg border border-slate-700/50 bg-slate-800/30 overflow-hidden"
                        >
                          {/* Group header row */}
                          <div
                            className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-700/30 transition"
                            onClick={() => setExpandedArchiveId(v => v === ag.id ? null : ag.id)}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium text-white truncate">{ag.name}</span>
                                <span className="font-mono text-xs text-amber-300/70 bg-amber-500/10 px-2 py-0.5 rounded">
                                  {ag.code}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                <span className="text-xs text-gray-500">
                                  {ag.branch} · Batch {ag.grad_year}
                                </span>
                                <span className="text-xs text-gray-600">·</span>
                                <span className="text-xs text-gray-500">
                                  {ag.marked_count} project{ag.marked_count !== 1 ? 's' : ''} marked
                                </span>
                                <span className="text-xs text-gray-600">·</span>
                                <span className="flex items-center gap-1 text-xs text-gray-500">
                                  <Clock size={10} />
                                  Deleted {new Date(ag.deleted_at).toLocaleDateString()}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={e => { e.stopPropagation(); exportArchivedExcel(ag, profile?.college_name ?? ''); }}
                                disabled={ag.marked_count === 0}
                                title="Download marks as Excel"
                                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-800/20 border border-emerald-700/40 text-emerald-300 hover:text-white hover:border-emerald-600 text-xs transition disabled:opacity-30"
                              >
                                <Download size={12} />
                                <span className="hidden sm:inline">Excel</span>
                              </button>
                              {expandedArchiveId === ag.id
                                ? <ChevronUp size={13} className="text-gray-400" />
                                : <ChevronDown size={13} className="text-gray-400" />}
                            </div>
                          </div>

                          {/* Expanded marks table */}
                          {expandedArchiveId === ag.id && (
                            <div className="border-t border-slate-700/40 px-3 py-2">
                              {ag.marks.length === 0 ? (
                                <p className="text-xs text-gray-500 py-2 text-center">No marks recorded for this group.</p>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-xs">
                                    <thead>
                                      <tr className="text-gray-500 border-b border-slate-700/40">
                                        <th className="text-left py-1.5 pr-3 font-medium">Project</th>
                                        <th className="text-left py-1.5 pr-3 font-medium">Author</th>
                                        <th className="text-right py-1.5 pr-3 font-medium">Score</th>
                                        <th className="text-right py-1.5 font-medium">Marked On</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-700/30">
                                      {ag.marks.map(m => {
                                        const pct = m.max_marks
                                          ? Math.round((m.marks / m.max_marks) * 100)
                                          : null;
                                        return (
                                          <tr key={m.project_id} className="hover:bg-slate-700/20">
                                            <td className="py-1.5 pr-3 text-gray-300 max-w-[180px] truncate">
                                              {m.title}
                                              {m.is_group_project && (
                                                <span className="ml-1 text-indigo-400/60 text-[10px]">(group)</span>
                                              )}
                                            </td>
                                            <td className="py-1.5 pr-3 text-gray-400 truncate max-w-[120px]">
                                              {m.author_name}
                                            </td>
                                            <td className="py-1.5 pr-3 text-right whitespace-nowrap">
                                              <span className="text-white font-medium">{m.marks}</span>
                                              <span className="text-gray-500">/{m.max_marks}</span>
                                              {pct !== null && (
                                                <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                                  pct >= 75 ? 'bg-emerald-500/15 text-emerald-300'
                                                    : pct >= 50 ? 'bg-yellow-500/15 text-yellow-300'
                                                    : 'bg-red-500/15 text-red-300'
                                                }`}>
                                                  {pct}%
                                                </span>
                                              )}
                                            </td>
                                            <td className="py-1.5 text-right text-gray-500 whitespace-nowrap">
                                              {new Date(m.updated_at).toLocaleDateString()}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                  {ag.marks.some(m => m.remarks) && (
                                    <div className="mt-2 space-y-1">
                                      <p className="text-[10px] text-gray-600 uppercase tracking-wider">Remarks</p>
                                      {ag.marks.filter(m => m.remarks).map(m => (
                                        <div key={m.project_id} className="flex gap-2 text-xs text-gray-400">
                                          <span className="text-gray-600 shrink-0">{m.title}:</span>
                                          <span>{m.remarks}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}

                      {/* Refresh link */}
                      {!archivedLoading && archivedGroups.length > 0 && (
                        <button
                          onClick={fetchArchivedGroups}
                          className="text-xs text-gray-600 hover:text-gray-400 transition flex items-center gap-1 mx-auto pt-1"
                        >
                          <RefreshCw size={10} /> Refresh
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* ── Project Edit Modal ──────────────────────────────────────────────────── */}
      {editingProject && (
        <ProjectEditModal
          project={editingProject}
          loading={projEditLoading}
          error={projEditError}
          onChange={(updated) => setEditingProject(updated)}
          onClose={() => setEditingProject(null)}
          onSave={async () => {
            setProjEditLoading(true);
            setProjEditError('');
            try {
              const data = await api.put<{ error?: string }>(`/api/projects/${editingProject.id}`, {
                title: editingProject.title,
                description: editingProject.description,
                status: editingProject.status,
                liveLink: editingProject.live_link,
                techStacks: editingProject.tech_stacks,
              });
              if (data.error) throw new Error(data.error);
              setEditingProject(null);
              setHandovers([]);
              refreshHandovers();
            } catch (err) {
              setProjEditError(err instanceof Error ? err.message : 'Update failed');
            } finally {
              setProjEditLoading(false);
            }
          }}
        />
      )}

      {/* ── Profile Edit Modal ──────────────────────────────────────────────────── */}
      {editField && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
          onClick={closeEdit}>
          <div className="glass bg-slate-900/95 w-full max-w-sm rounded-2xl p-8 relative"
            onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={closeEdit} className="absolute top-4 right-4 text-gray-400 hover:text-white transition">
              <X size={18} />
            </button>

            {editSuccess ? (
              <div className="text-center py-4 space-y-3">
                <CheckCircle size={36} className="text-emerald-400 mx-auto" />
                <p className="text-emerald-400 font-semibold">{editSuccess}</p>
              </div>
            ) : (
              <>
                <h3 className="text-xl font-bold mb-1">
                  Update {editField === 'mobile' ? 'Mobile Number' : 'Email Address'}
                </h3>
                <p className="text-gray-400 text-xs mb-5">
                  An OTP will be sent to your <span className="text-white">current email</span> to verify this change.
                </p>

                {editError && (
                  <p className="text-red-400 text-sm bg-red-500/10 p-2 rounded mb-4">{editError}</p>
                )}

                <input
                  type={editField === 'email' ? 'email' : 'tel'}
                  placeholder={editField === 'mobile' ? 'e.g. +919876543210' : 'new@college.edu'}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !editOtpSent && handleSendEditOtp()}
                  className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition mb-3"
                />

                {!editOtpSent ? (
                  <button
                    type="button"
                    onClick={handleSendEditOtp}
                    disabled={editLoading}
                    className="w-full py-3 rounded-lg bg-cyan-500 hover:bg-cyan-600 font-semibold transition disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <Send size={14} />
                    {editLoading ? 'Sending OTP...' : 'Send OTP to Current Email'}
                  </button>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      value={editOtp}
                      onChange={(e) => setEditOtp(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleConfirmEdit()}
                      maxLength={6}
                      className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition mb-3"
                    />
                    <button
                      type="button"
                      onClick={handleConfirmEdit}
                      disabled={editLoading}
                      className="w-full py-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold hover:opacity-90 transition disabled:opacity-50"
                    >
                      {editLoading ? 'Confirming...' : 'Confirm Update'}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
