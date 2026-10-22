import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, ExternalLink, User, Building2, GitBranch,
  Calendar, Bookmark, BookmarkCheck, Zap, Bug, CheckCircle2,
  Users, X, AlertOctagon, ChevronDown, Pencil, Star, Wrench, Bell,
  type LucideIcon,
} from 'lucide-react';
import { api, getValidToken } from '../utils/api';
import BASE_URL from '../utils/api';
import RubricMarkEditor from '../components/RubricMarkEditor';
import ApplyModal from '../components/ApplyModal';
import {
  RubricTemplate,
  CriterionScore,
  DEFAULT_RUBRIC_CRITERIA,
  getTemplateForGroup,
  getAllTemplates,
  setGroupRubric,
  getProjectScores,
  saveProjectScores,
} from '../utils/rubricStorage';

// Read from localStorage — avoids an extra API call
const getUser = (): { id?: number; role?: string; college_name?: string } => {
  try { return JSON.parse(localStorage.getItem('user') ?? 'null') ?? {}; }
  catch { return {}; }
};

const statusColors: Record<string, string> = {
  'Handover Ready':   'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'Need Maintainers': 'bg-yellow-500/20  text-yellow-300  border-yellow-500/30',
  'Active FYP':       'bg-blue-500/20    text-blue-300    border-blue-500/30',
  'Active':           'bg-blue-500/20    text-blue-300    border-blue-500/30',
};

const STATUS_LABELS: Record<string, string> = {
  'Need Maintainers': 'Need Improvement',
};

type AdminPostType = 'project' | 'hq_post' | 'announcement' | 'notice' | 'problem_statement' | 'hackathon';

// Post type badge config (mirrors ExploreVault)
const POST_TYPE_BADGE: Record<string, { label: string; color: string; bg: string; border: string }> = {
  hq_post:           { label: '✦ CodexCampusHQ', color: 'text-cyan-300',   bg: 'bg-cyan-500/20',   border: 'border-cyan-500/30' },
  announcement:      { label: '📢 Announcement',  color: 'text-amber-300',  bg: 'bg-amber-500/20',  border: 'border-amber-500/30' },
  notice:            { label: '⚡ Notice',         color: 'text-red-300',    bg: 'bg-red-500/20',    border: 'border-red-500/30' },
  problem_statement: { label: '🧩 Problem Statement', color: 'text-purple-300', bg: 'bg-purple-500/20', border: 'border-purple-500/30' },
  hackathon:         { label: '🏆 Hackathon',      color: 'text-green-300',  bg: 'bg-green-500/20',  border: 'border-green-500/30' },
};

const APPLY_TYPES   = new Set<AdminPostType>(['hq_post', 'problem_statement', 'hackathon']);
const ACK_TYPES     = new Set<AdminPostType>(['announcement', 'notice']);

interface Project {
  id: number;
  title: string;
  description?: string;
  author_name: string;
  author_email?: string;
  college_name?: string;
  author_branch?: string;
  author_grad_year?: number;
  tech_stacks?: string[];
  status?: string;
  live_link?: string;
  doc_url?: string;
  core_problem?: string;
  what_works?: string;
  known_bugs?: string;
  is_hq_post?: boolean;
  is_problem_stmt?: boolean;
  skills_required?: string;
  roles_needed?: string;
  stipend_amount?: string;
  duration?: string;
  evaluation_group_id?: number | null;
  group_faculty_id?: number | null;
  is_group_project?: boolean;
  // New post-type system
  post_type?: AdminPostType;
  acknowledged?: boolean;
  expires_at?: string | null;
}

interface SectionProps {
  icon: LucideIcon;
  color: string;
  title: string;
  children: React.ReactNode;
}

const Section = ({ icon: Icon, color, title, children }: SectionProps) => (
  <div className="glass rounded-xl p-5">
    <div className={`flex items-center gap-2 mb-3 ${color}`}>
      <Icon size={15} />
      <h3 className="text-sm font-semibold">{title}</h3>
    </div>
    <p className="text-gray-300 text-sm leading-relaxed">{children}</p>
  </div>
);

// ── Contribution Request Modal ─────────────────────────────────────────────
interface ContributeModalProps { projectId: number; projectTitle: string; mode: 'contribute' | 'maintain'; onClose: () => void; }
const ContributeModal = ({ projectId, projectTitle, mode, onClose }: ContributeModalProps) => {
  const currentUser = getUser();

  // Auto-fill from localStorage user profile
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
    collegeName: currentUser.college_name ?? storedUser?.college_name ?? '',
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
        fullName: form.fullName.trim(),
        personalEmail: form.personalEmail.trim(),
        collegeEmail: form.collegeEmail.trim() || undefined,
        mobile: form.mobile.trim(),
        currentYear: form.currentYear,
        collegeName: form.collegeName.trim() || undefined,
        message: form.message.trim() || undefined,
        mode,
      });
      if (res.error) throw new Error(res.error);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit. Please try again.');
    } finally {
      setLoading(false);
    }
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
              <p className="text-white font-medium">
                {mode === 'maintain' ? 'Application Submitted!' : 'Request Submitted!'}
              </p>
              <p className="text-sm text-gray-400">We'll review your application and get back to you soon.</p>
              <button onClick={onClose} className="mt-2 px-6 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm transition">Close</button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} autoComplete="on" className="space-y-3">
              {error && <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-xs rounded-lg p-2.5">{error}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs text-gray-400 mb-1">Full Name <span className="text-red-400">*</span></label>
                  <input
                    type="text" placeholder="Your full name" className={inputClass}
                    value={form.fullName} onChange={set('fullName')}
                    autoComplete="name" name="name"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Personal Email <span className="text-red-400">*</span></label>
                  <input
                    type="email" placeholder="you@gmail.com" className={inputClass}
                    value={form.personalEmail} onChange={set('personalEmail')}
                    autoComplete="email" name="email"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">College Email <span className="text-gray-600">(optional)</span></label>
                  <input
                    type="email" placeholder="you@college.edu" className={inputClass}
                    value={form.collegeEmail} onChange={set('collegeEmail')}
                    autoComplete="email" name="college-email"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Mobile <span className="text-red-400">*</span></label>
                  <input
                    type="tel" placeholder="+91XXXXXXXXXX" className={inputClass}
                    value={form.mobile} onChange={set('mobile')}
                    autoComplete="tel" name="tel"
                  />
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
                  <input
                    type="text" placeholder="Your college name" className={inputClass}
                    value={form.collegeName} onChange={set('collegeName')}
                    autoComplete="organization" name="organization"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-gray-400 mb-1">
                    {mode === 'maintain'
                      ? 'Why do you want to maintain this project?'
                      : 'Why do you want to contribute?'}{' '}
                    <span className="text-gray-600">(optional)</span>
                  </label>
                  <textarea rows={3}
                    placeholder={mode === 'maintain'
                      ? 'Describe your technical skills and availability…'
                      : 'Tell us about your relevant experience or motivation…'}
                    className={inputClass} value={form.message} onChange={set('message')}
                    autoComplete="off"
                  />
                </div>
              </div>
              <button type="submit" disabled={loading}
                className={`w-full py-2.5 rounded-xl text-white font-semibold text-sm hover:opacity-90 transition disabled:opacity-50 mt-1 bg-gradient-to-r ${
                  mode === 'maintain'
                    ? 'from-yellow-500 to-orange-500'
                    : 'from-cyan-500 to-blue-500'
                }`}>
                {loading ? 'Submitting…' : mode === 'maintain' ? 'Submit Maintainer Application' : 'Submit Contribution Request'}
              </button>
            </form>
          )}
        </div>
    </div>
  );
};

// ── Report Modal ──────────────────────────────────────────────────────────────
interface ReportModalProps { projectId: number; onClose: () => void; }
const ReportModal = ({ projectId, onClose }: ReportModalProps) => {
  const [category, setCategory]     = useState('');
  const [severity, setSeverity]     = useState('medium');
  const [description, setDescription] = useState('');
  const [loading, setLoading]       = useState(false);
  const [success, setSuccess]       = useState(false);
  const [error, setError]           = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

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

  const CATEGORIES = [
    { val: 'suspicious_file', label: 'Suspicious File or Link' },
    { val: 'spam',            label: 'Spam or Irrelevant Content' },
    { val: 'inappropriate',   label: 'Inappropriate Content' },
    { val: 'copyright',       label: 'Copyright Violation' },
    { val: 'other',           label: 'Other' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category) { setError('Please select a category.'); return; }
    setLoading(true); setError('');
    try {
      const res = await api.post<{ message?: string; error?: string }>(
        `/api/projects/${projectId}/report`,
        { category, severity, description: description.trim() || undefined }
      );
      if (res.error) throw new Error(res.error);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full bg-slate-800/50 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:ring-2 focus:ring-cyan-500 outline-none placeholder-gray-500 transition';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto py-8 px-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="glass rounded-2xl p-6 w-full max-w-md border border-slate-700 my-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <AlertOctagon size={16} className="text-red-400" />
            <h3 className="text-base font-semibold text-white">Report Content</h3>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition"><X size={18} /></button>
        </div>

        {success ? (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 size={36} className="text-emerald-400 mx-auto" />
            <p className="text-white font-medium">Report Submitted</p>
            <p className="text-sm text-gray-400">Our team will review this. Thank you for helping keep the platform safe.</p>
            <button onClick={onClose} className="mt-2 px-6 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm transition">Close</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-xs rounded-lg p-2.5">{error}</div>}

            {/* Category */}
            <div>
              <label className="block text-xs text-gray-400 mb-2 font-medium">What's the issue? <span className="text-red-400">*</span></label>
              <div className="space-y-1.5">
                {CATEGORIES.map(c => (
                  <label key={c.val} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition ${category === c.val ? 'border-red-500/50 bg-red-500/5' : 'border-slate-700 hover:border-slate-600'}`}>
                    <input type="radio" name="reportCategory" value={c.val} checked={category === c.val}
                      onChange={() => setCategory(c.val)} className="accent-red-500" />
                    <span className="text-sm text-white">{c.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Optional description */}
            <div>
              <label className="block text-xs text-gray-400 mb-1">Additional details <span className="text-gray-600">(optional)</span></label>
              <textarea rows={2} placeholder="Describe what you found…" className={inputClass}
                value={description} onChange={e => setDescription(e.target.value)} />
            </div>

            {/* Advanced: severity — collapsed by default */}
            <div>
              <button type="button" onClick={() => setShowAdvanced(v => !v)}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-400 transition">
                <ChevronDown size={12} className={`transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
                Severity (optional)
              </button>
              {showAdvanced && (
                <div className="flex gap-2 mt-2">
                  {(['low', 'medium', 'high'] as const).map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSeverity(s)}
                      className={`flex-1 text-center py-1.5 rounded-lg border cursor-pointer text-xs font-medium transition capitalize ${
                        severity === s
                          ? s === 'high'   ? 'border-red-500/60 bg-red-500/10 text-red-300'
                          : s === 'medium' ? 'border-yellow-500/60 bg-yellow-500/10 text-yellow-300'
                          :                  'border-slate-600 bg-slate-700 text-gray-300'
                          : 'border-slate-700 text-gray-500 hover:border-slate-600'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose}
                className="flex-1 py-2 rounded-lg border border-slate-700 text-gray-400 hover:text-white text-sm transition">
                Cancel
              </button>
              <button type="submit" disabled={loading || !category}
                className="flex-1 py-2 rounded-lg bg-red-600/80 hover:bg-red-600 text-white text-sm font-medium transition disabled:opacity-40">
                {loading ? 'Submitting…' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const ProjectDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const currentUser = getUser();
  const isFaculty = currentUser.role === 'faculty';
  const currentUserId = currentUser.id as number | undefined;

  const [contributeMode, setContributeMode] = useState<'contribute' | 'maintain' | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [showApply, setShowApply]   = useState(false);
  const [applyModalKey, setApplyModalKey] = useState(0);

  // ── React Query: project detail ───────────────────────────────────────────
  // Seeded from the explore-projects cache when available (stale-while-revalidate).
  // placeholderData pulls the matching entry from the vault list so the page
  // renders immediately with cached content even before the detail fetch returns.
  const {
    data: projectData,
    isLoading: loading,
    error: projectFetchError,
  } = useQuery({
    queryKey: ['project', id],
    queryFn: () => api.get<{ error?: string; project?: Project }>(`/api/projects/${id}`),
    enabled: !!id,
    staleTime: 30_000,
    placeholderData: () => {
      // Pull from explore-projects cache if already loaded
      type CachedList = Project[] | undefined;
      const cached = qc.getQueriesData<CachedList>({ queryKey: ['explore-projects'] });
      for (const [, data] of cached) {
        if (!Array.isArray(data)) continue;
        const found = data.find(p => String(p.id) === id);
        if (found) return { project: found };
      }
      return undefined;
    },
  });
  const project = projectData?.project ?? null;
  const error = projectFetchError instanceof Error ? projectFetchError.message : (projectFetchError ? 'Failed to load project' : '');

  // Pre-seed acknowledgement from project data
  const [isAcked, setIsAcked] = useState(false);
  useEffect(() => {
    if (project?.acknowledged) setIsAcked(true);
  }, [project?.acknowledged]);

  // ── React Query: saved state ──────────────────────────────────────────────
  // Shared cache key with ExploreVault so bookmarks are consistent across pages
  const { data: savedData } = useQuery({
    queryKey: ['saved-ids'],
    queryFn: () => api.get<{ projects?: { id: number }[] }>('/api/users/saved'),
    staleTime: 60_000,
  });
  const saved = (savedData?.projects ?? []).some(p => String(p.id) === id);
  const [saveLoading, setSaveLoading] = useState(false);

  // ── React Query: faculty mark ─────────────────────────────────────────────
  const { data: markData } = useQuery({
    queryKey: ['project-mark', id],
    queryFn: () => api.get<{ mark?: { marks: number; max_marks: number; remarks: string | null } | null }>(
      `/api/projects/${id}/marks`
    ),
    enabled: isFaculty && !!id,
    staleTime: 30_000,
  });
  const existingMark = markData?.mark ?? null;

  // ── Mark form local state (stays local — not cached) ─────────────────────
  const [showMarkForm, setShowMarkForm]   = useState(false);
  const [markInput, setMarkInput]         = useState('');
  const [maxMarkInput, setMaxMarkInput]   = useState('100');
  const [remarkInput, setRemarkInput]     = useState('');
  const [savingMark, setSavingMark]       = useState(false);
  const [markError, setMarkError]         = useState('');
  const [markSaved, setMarkSaved]         = useState(false);

  // Sync mark form fields when cached mark data loads / updates
  useEffect(() => {
    if (existingMark) {
      setMarkInput(String(existingMark.marks));
      setMaxMarkInput(String(existingMark.max_marks));
      setRemarkInput(existingMark.remarks ?? '');
    }
  }, [existingMark]);

  // ── Rubric template (localStorage — no API call needed) ───────────────────
  const [rubricTemplate, setRubricTemplate] = useState<RubricTemplate | null>(null);
  useEffect(() => {
    if (!isFaculty || !project) return;
    if (project.evaluation_group_id) {
      const groupId = project.evaluation_group_id;
      const direct = getTemplateForGroup(groupId);
      if (direct) {
        setRubricTemplate(direct);
      } else {
        const all = getAllTemplates();
        if (all.length > 0) {
          setGroupRubric(groupId, all[0].id);
          setRubricTemplate(all[0]);
        } else {
          setRubricTemplate({
            id: `default_${groupId}`,
            name: 'Default Marking Scheme',
            criteria: DEFAULT_RUBRIC_CRITERIA,
            createdAt: new Date().toISOString(),
          });
        }
      }
    } else {
      setRubricTemplate(null);
    }
  }, [isFaculty, project]);

  const openMarkForm = () => { setShowMarkForm(true); setMarkError(''); setMarkSaved(false); };
  const closeMarkForm = () => { setShowMarkForm(false); setMarkError(''); };

  const saveMark = async () => {
    const marks    = parseFloat(markInput);
    const maxMarks = parseFloat(maxMarkInput);
    if (isNaN(marks) || marks < 0)          { setMarkError('Enter a valid mark'); return; }
    if (isNaN(maxMarks) || maxMarks <= 0)   { setMarkError('Enter a valid max marks'); return; }
    if (marks > maxMarks)                   { setMarkError('Marks cannot exceed max marks'); return; }
    setSavingMark(true);
    setMarkError('');
    try {
      const result = await api.post<{ error?: string }>(
        `/api/projects/${id}/marks`,
        { marks, max_marks: maxMarks, remarks: remarkInput }
      );
      if (result.error) throw new Error(result.error);
      // Update mark cache directly — no refetch needed
      qc.setQueryData(['project-mark', id], { mark: { marks, max_marks: maxMarks, remarks: remarkInput } });
      setMarkSaved(true);
      setShowMarkForm(false);
    } catch (err) {
      setMarkError(err instanceof Error ? err.message : 'Failed to save marks');
    } finally {
      setSavingMark(false);
    }
  };

  // ── Save via rubric evaluation ────────────────────────────────────────────
  const saveRubricMark = async (
    scores: CriterionScore[],
    total: number,
    maxTotal: number,
    remark: string,
  ) => {
    setSavingMark(true);
    setMarkError('');
    try {
      const result = await api.post<{ error?: string }>(
        `/api/projects/${id}/marks`,
        { marks: total, max_marks: maxTotal, remarks: remark }
      );
      if (result.error) throw new Error(result.error);
      if (id) saveProjectScores(parseInt(id, 10), scores);
      // Update mark cache directly — no refetch needed
      qc.setQueryData(['project-mark', id], { mark: { marks: total, max_marks: maxTotal, remarks: remark } });
      setRemarkInput(remark);
      setMarkSaved(true);
      setShowMarkForm(false);
    } catch (err) {
      setMarkError(err instanceof Error ? err.message : 'Failed to save marks');
    } finally {
      setSavingMark(false);
    }
  };

  const handleAcknowledge = async () => {
    setIsAcked(true); // optimistic
    try {
      await api.post(`/api/projects/${id}/acknowledge`, {});
    } catch {
      setIsAcked(false); // revert on failure
    }
  };

  const openApplyModal = () => {
    setShowApply(true);
    setApplyModalKey(k => k + 1);
  };

  const toggleSave = async () => {
    setSaveLoading(true);
    // Optimistic update in the shared saved-ids cache
    qc.setQueryData<{ projects?: { id: number }[] }>(['saved-ids'], old => {
      const ids = (old?.projects ?? []).map(p => p.id);
      const numId = Number(id);
      const next = saved ? ids.filter(i => i !== numId) : [...ids, numId];
      return { projects: next.map(i => ({ id: i })) };
    });
    try {
      if (saved) {
        await api.delete(`/api/users/saved/${id}`);
      } else {
        await api.post(`/api/users/saved/${id}`, {});
      }
    } catch {
      // Roll back on failure
      qc.setQueryData<{ projects?: { id: number }[] }>(['saved-ids'], old => {
        const ids = (old?.projects ?? []).map(p => p.id);
        const numId = Number(id);
        const rolled = saved ? [...ids, numId] : ids.filter(i => i !== numId);
        return { projects: rolled.map(i => ({ id: i })) };
      });
    } finally {
      setSaveLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-pulse">
        <div className="h-8 bg-slate-800 rounded w-2/3"></div>
        <div className="h-4 bg-slate-800/60 rounded w-1/3"></div>
        <div className="h-48 bg-slate-800 rounded-2xl"></div>
        <div className="h-32 bg-slate-800/60 rounded-2xl"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto text-center py-20">
        <p className="text-red-400 text-lg mb-4">{error}</p>
        <button onClick={() => navigate('/explore')} className="text-cyan-400 hover:underline text-sm">
          ← Back to Explore
        </button>
      </div>
    );
  }

  if (!project) return null;
  const p = project;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Back */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition"
      >
        <ArrowLeft size={15} /> Back
      </button>

      {/* Header card */}
      <div className="glass rounded-2xl p-8">
        {/* Badges row — post type + archived + group project */}
        {(() => {
          const pt = p.post_type ?? (p.is_hq_post ? 'hq_post' : 'project');
          const badge = pt !== 'project' ? POST_TYPE_BADGE[pt] : null;
          const isExpired = pt !== 'project' && !!p.expires_at && new Date(p.expires_at) <= new Date();
          return (badge || p.is_group_project || isExpired) ? (
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              {badge && (
                <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${badge.bg} ${badge.color} border ${badge.border}`}>
                  {badge.label}
                </span>
              )}
              {isExpired && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-700/80 text-gray-400 border border-slate-600/50">
                  🗄 Archived
                </span>
              )}
              {p.is_group_project && pt === 'project' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25">
                  👥 Group Project
                </span>
              )}
            </div>
          ) : null;
        })()}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          {(() => {
            const pt = p.post_type ?? (p.is_hq_post ? 'hq_post' : 'project');
            const isAdminPost = pt !== 'project';
            return (
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl md:text-3xl font-bold leading-tight">{p.title}</h1>
                <div className="flex flex-wrap gap-3 mt-3 text-sm text-gray-400">
                  <span className="flex items-center gap-1.5">
                    <User size={13} className="text-cyan-400" />
                    {isAdminPost ? 'CodexCampus' : p.author_name}
                  </span>
                  {!isAdminPost && p.college_name && (
                    <span className="flex items-center gap-1.5">
                      <Building2 size={13} className="text-blue-400" />
                      {p.college_name}
                    </span>
                  )}
                  {!isAdminPost && p.author_branch && (
                    <span className="flex items-center gap-1.5">
                      <GitBranch size={13} className="text-purple-400" />
                      {p.author_branch}
                    </span>
                  )}
                  {!isAdminPost && p.author_grad_year && (
                    <span className="flex items-center gap-1.5">
                      <Calendar size={13} className="text-emerald-400" />
                      Class of {p.author_grad_year}
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="flex items-center gap-3 flex-shrink-0">
            {p.status && (p.post_type ?? (p.is_hq_post ? 'hq_post' : 'project')) === 'project' && (
              <span className={`text-xs px-3 py-1.5 rounded-full font-medium border ${statusColors[p.status] ?? 'bg-slate-600/30 text-gray-300 border-slate-600/30'}`}>
                {STATUS_LABELS[p.status] ?? p.status}
              </span>
            )}
            <button
              onClick={toggleSave}
              disabled={saveLoading}
              title={saved ? 'Unsave project' : 'Save project'}
              className="text-gray-400 hover:text-cyan-400 transition disabled:opacity-50"
            >
              {saved ? <BookmarkCheck size={20} className="text-cyan-400" /> : <Bookmark size={20} />}
            </button>
            {/* Report button — visible to students and faculty only, not superadmin */}
            {getUser().role !== 'superadmin' && (
              <button
                type="button"
                onClick={() => setShowReport(true)}
                title="Report this project"
                className="text-gray-600 hover:text-red-400 transition"
              >
                <AlertOctagon size={17} />
              </button>
            )}
          </div>
        </div>

        {/* Description */}
        {p.description && (
          <p className="text-gray-300 mt-6 text-sm leading-relaxed">{p.description}</p>
        )}

        {/* Tech stacks */}
        {p.tech_stacks && p.tech_stacks.filter(Boolean).length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {p.tech_stacks.filter(Boolean).map((t) => (
              <span key={t} className="bg-slate-700 px-3 py-1 rounded-full text-xs font-medium">{t}</span>
            ))}
          </div>
        )}

        {/* Links */}
        <div className="mt-6 flex flex-wrap gap-4">
          {p.live_link && (
            <a
              href={p.live_link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-cyan-400 hover:underline"
            >
              <ExternalLink size={14} />
              {(p.post_type ?? (p.is_hq_post ? 'hq_post' : 'project')) === 'hackathon'
                ? 'Register Now'
                : 'View Project / Repo'}
            </a>
          )}
          {p.doc_url && (
            <button
              className="flex items-center gap-2 text-sm text-blue-400 hover:underline"
              onClick={async () => {
                const token = getValidToken();
                const res = await fetch(`${BASE_URL}/api/projects/${p.id}/doc`, {
                  headers: { Authorization: `Bearer ${token}` },
                });
                const { url } = await res.json() as { url?: string };
                if (url) window.open(url, '_blank');
              }}
            >
              <span>📄</span> View Report / Docs
            </button>
          )}
        </div>

        {/* Extra details block — only render fields that are non-empty */}
        {(p.skills_required?.trim() || p.roles_needed?.trim() || p.stipend_amount?.trim() || p.duration?.trim()) && (
          <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
            {p.skills_required?.trim() && (
              <div className="col-span-2 bg-slate-800/50 rounded-xl px-4 py-3">
                <p className="text-xs text-gray-500 mb-1">Skills Required</p>
                <p className="text-white">{p.skills_required}</p>
              </div>
            )}
            {p.roles_needed?.trim() && (
              <div className="bg-slate-800/50 rounded-xl px-4 py-3">
                <p className="text-xs text-gray-500 mb-1">Roles Needed</p>
                <p className="text-white">{p.roles_needed}</p>
              </div>
            )}
            {p.stipend_amount?.trim() && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">
                <p className="text-xs text-gray-500 mb-1">Stipend</p>
                <p className="text-emerald-300 font-semibold">{p.stipend_amount}</p>
              </div>
            )}
            {p.duration?.trim() && (
              <div className="bg-slate-800/50 rounded-xl px-4 py-3">
                <p className="text-xs text-gray-500 mb-1">Duration</p>
                <p className="text-white">{p.duration}</p>
              </div>
            )}
          </div>
        )}

        {/* ── CTA buttons — differ per post type ───────────────────────────── */}
        {(() => {
          const pt = p.post_type ?? (p.is_hq_post ? 'hq_post' : 'project');
          const isSuperAdmin = currentUser.role === 'superadmin';
          const isApplyType  = APPLY_TYPES.has(pt as AdminPostType);
          const isAckType    = ACK_TYPES.has(pt as AdminPostType);

          // New post types — Apply Now
          if (isApplyType && !isSuperAdmin) return (
            <div className="mt-5">
              <button type="button" onClick={openApplyModal}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold text-sm hover:opacity-90 transition shadow-lg shadow-cyan-500/20">
                <Users size={15} /> Apply Now
              </button>
            </div>
          );

          // New post types — Acknowledge
          if (isAckType && !isSuperAdmin) return (
            <div className="mt-5">
              <button
                type="button"
                onClick={!isAcked ? handleAcknowledge : undefined}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition ${
                  isAcked
                    ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 cursor-default'
                    : 'bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                <Bell size={15} />
                {isAcked ? '✓ Acknowledged' : 'Acknowledge this notice'}
              </button>
            </div>
          );

          // Legacy project CTAs (contribute / maintain) — unchanged
          return (
            <>
              {p.is_hq_post && p.is_problem_stmt && (
                <div className="mt-5">
                  <button type="button" onClick={() => setContributeMode('contribute')}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold text-sm hover:opacity-90 transition shadow-lg shadow-cyan-500/20">
                    <Users size={15} /> Request to Contribute
                  </button>
                </div>
              )}
              {p.is_hq_post && p.status === 'Need Maintainers' && pt === 'project' && (
                <div className="mt-5 flex flex-wrap gap-3">
                  <button type="button" onClick={() => setContributeMode('maintain')}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 text-white font-semibold text-sm hover:opacity-90 transition shadow-lg shadow-yellow-500/20">
                    <Wrench size={15} /> Apply to Maintain This Project
                  </button>
                  <button type="button" onClick={() => setContributeMode('contribute')}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold text-sm hover:opacity-90 transition shadow-lg shadow-cyan-500/20">
                    <Users size={15} /> Request to Contribute
                  </button>
                </div>
              )}
            </>
          );
        })()}

        {/* Contact student — removed until November */}

        {/* ── Faculty Mark Panel ── */}
        {isFaculty && !p.is_hq_post && !!p.evaluation_group_id && p.group_faculty_id === currentUserId && (
          <div className="mt-5 border-t border-slate-700/50 pt-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Star size={14} className="text-indigo-400" />
                <span className="text-sm font-semibold text-gray-200">Evaluation</span>
                {existingMark && !showMarkForm && (
                  <span className="font-mono text-sm font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-lg">
                    {existingMark.marks}/{existingMark.max_marks}
                  </span>
                )}
                {markSaved && !showMarkForm && (
                  <span className="text-xs text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 size={12} /> Saved
                  </span>
                )}
              </div>
              {!showMarkForm && (
                <button
                  onClick={openMarkForm}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition border ${
                    existingMark
                      ? 'bg-slate-700/60 hover:bg-slate-700 text-gray-300 border-slate-600'
                      : 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border-indigo-500/20'
                  }`}
                >
                  <Pencil size={11} />
                  {existingMark ? 'Edit Mark' : 'Add Mark'}
                </button>
              )}
            </div>

            {/* Existing remark display */}
            {existingMark?.remarks && !showMarkForm && (
              <p className="text-xs text-gray-400 italic mb-3">"{existingMark.remarks}"</p>
            )}

            {/* Inline mark editor — rubric-based when template exists, plain otherwise */}
            {showMarkForm && rubricTemplate && id && (
              <RubricMarkEditor
                template={rubricTemplate}
                initialScores={getProjectScores(parseInt(id, 10))}
                remarkInput={remarkInput}
                savingMark={savingMark}
                markError={markError}
                onSave={saveRubricMark}
                onCancel={closeMarkForm}
                onRemarkChange={setRemarkInput}
                isGroupProject={p.is_group_project}
              />
            )}
            {showMarkForm && !rubricTemplate && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3 items-end">
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Marks</label>
                    <input
                      type="number" min={0} step={0.5}
                      value={markInput} onChange={e => setMarkInput(e.target.value)}
                      placeholder="85"
                      className="w-24 bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Out of</label>
                    <input
                      type="number" min={1}
                      value={maxMarkInput} onChange={e => setMaxMarkInput(e.target.value)}
                      className="w-20 bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="flex-1 min-w-[160px]">
                    <label className="text-xs text-gray-500 mb-1 block">Remarks (optional)</label>
                    <input
                      type="text"
                      value={remarkInput} onChange={e => setRemarkInput(e.target.value)}
                      placeholder="e.g. Good frontend work"
                      maxLength={500}
                      className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                {markError && (
                  <p className="text-xs text-red-400">{markError}</p>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={saveMark} disabled={savingMark}
                    className="px-4 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-medium transition disabled:opacity-50"
                  >
                    {savingMark ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    onClick={closeMarkForm}
                    className="px-4 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300 text-xs transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detail sections */}
      {(p.core_problem || p.what_works || p.known_bugs) && (
        <div className="grid md:grid-cols-3 gap-4">
          {p.core_problem && (
            <Section icon={Zap} color="text-yellow-400" title="Core Problem">
              {p.core_problem}
            </Section>
          )}
          {p.what_works && (
            <Section icon={CheckCircle2} color="text-emerald-400" title="What Works">
              {p.what_works}
            </Section>
          )}
          {p.known_bugs && (
            <Section icon={Bug} color="text-red-400" title="Known Bugs">
              {p.known_bugs}
            </Section>
          )}
        </div>
      )}

      {/* Contribution / Maintainer modal (legacy project flow) */}
      {contributeMode && project && (
        <ContributeModal
          projectId={project.id}
          projectTitle={project.title}
          mode={contributeMode}
          onClose={() => setContributeMode(null)}
        />
      )}

      {/* Apply Now modal (new superadmin post types) */}
      {showApply && project && APPLY_TYPES.has((project.post_type ?? (project.is_hq_post ? 'hq_post' : 'project')) as AdminPostType) && (
        <ApplyModal
          key={applyModalKey}
          postId={project.id}
          postType={(project.post_type ?? 'hq_post') as 'hq_post' | 'problem_statement' | 'hackathon'}
          postTitle={project.title}
          onClose={() => setShowApply(false)}
        />
      )}

      {/* Report modal */}
      {showReport && project && (
        <ReportModal
          projectId={project.id}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
};

export default ProjectDetail;
