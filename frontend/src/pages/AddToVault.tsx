import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ExternalLink, X, Building2 } from 'lucide-react';
import { api } from '../utils/api';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const getUser = (): { college_name?: string; role?: string; grad_year?: number; branch?: string } => {
  try { return JSON.parse(localStorage.getItem('user') ?? 'null') ?? {}; }
  catch { return {}; }
};

interface SimilarProject {
  id: number; title: string; author_name: string;
  author_branch?: string; author_grad_year?: number; status?: string;
}

interface FormState {
  title: string; description: string; coreProblem: string;
  whatWorks: string; knownBugs: string; status: string;
  liveLink: string; isGroupProject: boolean; teamEmails: string; techStacks: string;
  evaluationGroupCode: string;
}

// Superadmin-only fields shared across all admin post types
interface AdminPostState {
  postType: 'project' | 'hq_post' | 'announcement' | 'notice' | 'problem_statement' | 'hackathon';
  hqVisibility: 'public' | 'selected' | 'private';
  hqAudience: 'both' | 'students' | 'faculty';
  selectedColleges: string[];
  // hq_post
  skillsRequired: string;
  rolesNeeded: string;
  stipendAmount: string;
  duration: string;
  // notice
  urgencyLevel: 'info' | 'warning' | 'critical';
  // hackathon
  deadline: string;
  // announcement / notice / hackathon
  expiresAt: string;
  // problem_statement (reuses skillsRequired, duration from above)
}

// Post type metadata
const POST_TYPE_META: Record<
  AdminPostState['postType'],
  { label: string; badge: string; color: string; desc: string }
> = {
  project:           { label: 'Student Project',    badge: '',          color: '',                desc: 'Regular vault project — your work' },
  hq_post:           { label: 'HQ Post',            badge: 'HQ',        color: 'text-cyan-300',   desc: 'Opportunities / job postings for students or faculty' },
  announcement:      { label: 'Announcement',        badge: 'ANN',       color: 'text-amber-300',  desc: 'Platform-wide announcement — read-only for users' },
  notice:            { label: 'Notice',              badge: 'NOTICE',    color: 'text-red-300',    desc: 'Urgent notice — users must acknowledge' },
  problem_statement: { label: 'Problem Statement',   badge: 'PROB',      color: 'text-purple-300', desc: 'Open problem for student contributors' },
  hackathon:         { label: 'Hackathon',           badge: 'HACK',      color: 'text-green-300',  desc: 'Hackathon / coding event with registration link' },
};

const AddToVault = () => {
  const navigate  = useNavigate();
  const user      = getUser();
  const isSuperAdmin = user.role === 'superadmin';

  const [isGroup, setIsGroup]   = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [success, setSuccess]   = useState(false);
  const [docFile, setDocFile]   = useState<File | null>(null);
  const [docError, setDocError] = useState('');

  // Group code batch-mismatch warning (non-blocking)
  const [groupCodeWarning, setGroupCodeWarning] = useState('');

  // Duplicate detection (student project path only)
  const [similarProjects, setSimilarProjects] = useState<SimilarProject[]>([]);
  const [dupDismissed, setDupDismissed]       = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Base form (student path — unchanged)
  const [form, setForm] = useState<FormState>({
    title: '', description: '', coreProblem: '', whatWorks: '',
    knownBugs: '', status: 'Handover Ready', liveLink: '',
    isGroupProject: false, teamEmails: '', techStacks: '',
    evaluationGroupCode: '',
  });

  // Superadmin post state
  const [admin, setAdmin] = useState<AdminPostState>({
    postType: 'project',
    hqVisibility: 'public',
    hqAudience: 'both',
    selectedColleges: [],
    skillsRequired: '', rolesNeeded: '', stipendAmount: '', duration: '',
    urgencyLevel: 'info',
    deadline: '',
    expiresAt: '',
  });

  // Fetch registered colleges (superadmin only) — shared cache with AdminDashboard CollegesTab
  const { data: collegeListData } = useQuery({
    queryKey: ['admin-colleges'],
    queryFn: () => api.get<{ colleges: { college_name: string }[] }>('/api/admin/colleges'),
    enabled: isSuperAdmin,
    staleTime: 5 * 60_000,
  });
  const availableColleges = (collegeListData?.colleges ?? []).map(c => c.college_name);

  const setField = (field: keyof FormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = e.target.value;
      setForm(f => ({ ...f, [field]: value }));
      if (field === 'title') {
        setDupDismissed(false);
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (value.trim().split(/\s+/).length < 3) { setSimilarProjects([]); return; }
        debounceRef.current = setTimeout(async () => {
          try {
            const college = user.college_name || '';
            const data = await api.get<{ projects?: SimilarProject[] }>(
              `/api/projects/similar?title=${encodeURIComponent(value.trim())}&college=${encodeURIComponent(college)}`
            );
            setSimilarProjects(data.projects ?? []);
          } catch { setSimilarProjects([]); }
        }, 600);
      }
    };

  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setDocError('');
    if (!file) { setDocFile(null); return; }
    if (file.size > MAX_FILE_SIZE) {
      setDocError('File exceeds 5 MB limit. Please choose a smaller file.');
      e.target.value = '';
      setDocFile(null);
      return;
    }
    setDocFile(file);
  };

  const toggleCollege = (name: string) => {
    setAdmin(a => ({
      ...a,
      selectedColleges: a.selectedColleges.includes(name)
        ? a.selectedColleges.filter(c => c !== name)
        : [...a.selectedColleges, name],
    }));
  };

  // ── Validation per post type ──────────────────────────────────────────────
  const validate = (): string | null => {
    const { postType } = admin;

    // All types require title and description
    if (!form.title.trim()) return 'Title is required.';
    if (!form.description.trim()) return 'Description is required.';

    if (postType === 'project') {
      if (!form.techStacks.trim()) return 'Tech stack is required.';
    }
    if (postType === 'hackathon') {
      if (!form.liveLink.trim()) return 'Registration link is required for hackathon posts.';
    }
    if ((postType === 'hq_post' || postType === 'announcement' || postType === 'notice' || postType === 'problem_statement' || postType === 'hackathon') &&
        admin.hqVisibility === 'selected' && admin.selectedColleges.length === 0) {
      return 'Please select at least one college for "Selected Colleges" visibility.';
    }
    if (admin.expiresAt.trim()) {
      const d = new Date(admin.expiresAt.trim());
      if (isNaN(d.getTime()) || d <= new Date()) return 'Expiry date must be a valid future date.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }

    setLoading(true);
    setError('');

    try {
      const { postType } = admin;
      const fd = new FormData();

      // Common fields
      fd.append('title',       form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('postType',    postType);

      if (postType === 'project') {
        // ── Student project path (unchanged) ─────────────────────────────
        const techStacksArr = form.techStacks.split(',').map(t => t.trim()).filter(Boolean);
        const teamEmailsArr = isGroup ? form.teamEmails.split(',').map(e => e.trim()).filter(Boolean) : [];
        fd.append('coreProblem',    form.coreProblem.trim());
        fd.append('whatWorks',      form.whatWorks.trim());
        fd.append('knownBugs',      form.knownBugs.trim());
        fd.append('status',         form.status);
        fd.append('liveLink',       form.liveLink.trim());
        fd.append('isGroupProject', String(isGroup));
        fd.append('techStacks',     JSON.stringify(techStacksArr));
        fd.append('teamEmails',     JSON.stringify(teamEmailsArr));
        if (docFile) fd.append('docFile', docFile);
        if (form.evaluationGroupCode.trim()) {
          fd.append('evaluationGroupCode', form.evaluationGroupCode.trim());
        }

      } else {
        // ── Superadmin post types ─────────────────────────────────────────
        fd.append('hqVisibility', admin.hqVisibility);
        fd.append('hqAudience',   admin.hqAudience);
        if (admin.expiresAt.trim()) fd.append('expiresAt', new Date(admin.expiresAt.trim()).toISOString());
        if (admin.hqVisibility === 'selected') {
          fd.append('hqColleges', JSON.stringify(admin.selectedColleges));
        }

        if (postType === 'hq_post') {
          fd.append('isHqPost',       'true');
          fd.append('isProblemStmt',  'false');
          if (admin.skillsRequired.trim()) fd.append('skillsRequired', admin.skillsRequired.trim());
          if (admin.rolesNeeded.trim())    fd.append('rolesNeeded',    admin.rolesNeeded.trim());
          if (admin.stipendAmount.trim())  fd.append('stipendAmount',  admin.stipendAmount.trim());
          if (admin.duration.trim())       fd.append('duration',       admin.duration.trim());
          if (form.liveLink.trim())        fd.append('liveLink',       form.liveLink.trim());
        }

        if (postType === 'problem_statement') {
          fd.append('isProblemStmt',  'true');
          if (admin.skillsRequired.trim()) fd.append('skillsRequired', admin.skillsRequired.trim());
          if (admin.duration.trim())       fd.append('duration',       admin.duration.trim());
        }

        if (postType === 'hackathon') {
          fd.append('liveLink', form.liveLink.trim());
          if (admin.deadline.trim()) fd.append('deadline', admin.deadline.trim());
        }

        if (postType === 'notice') {
          fd.append('urgencyLevel', admin.urgencyLevel);
        }
      }

      const data = await api.postForm<{ error?: string }>('/api/projects', fd);
      if (data.error) throw new Error(data.error);
      setSuccess(true);
      if (postType === 'project') {
        setTimeout(() => navigate('/dashboard?tab=handovers'), 1800);
      } else {
        setTimeout(() => navigate('/admin'), 1800);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full bg-slate-800/50 border border-slate-700 rounded-lg p-3 text-white focus:ring-2 focus:ring-cyan-500 outline-none placeholder-gray-500 transition';

  if (success) {
    const pt = admin.postType;
    return (
      <div className="max-w-2xl mx-auto glass p-12 rounded-2xl text-center space-y-4">
        <div className="text-5xl">{pt === 'project' ? '🎉' : '📢'}</div>
        <h2 className="text-2xl font-bold text-cyan-400">
          {pt === 'project'
            ? 'Project Added to Vault!'
            : `${POST_TYPE_META[pt]?.label || 'Post'} Published!`}
        </h2>
        <p className="text-gray-400">
          {pt === 'project' ? 'Redirecting to your dashboard…' : 'Redirecting to admin panel…'}
        </p>
      </div>
    );
  }

  // ── Shared audience + visibility panel (all superadmin post types) ─────────
  const AudiencePanel = () => (
    <div className="space-y-4 pt-3 border-t border-slate-700/60">
      {/* Visibility */}
      <div>
        <p className="text-xs text-gray-400 mb-2 font-medium">Visibility</p>
        <div className="space-y-2">
          {([
            { val: 'public',   label: 'Public',            sub: 'Visible to all registered users matching the audience' },
            { val: 'selected', label: 'Selected Colleges', sub: 'Only users from colleges you choose' },
            { val: 'private',  label: 'Private (Draft)',   sub: 'Only visible to you' },
          ] as const).map(opt => (
            <label key={opt.val} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${admin.hqVisibility === opt.val ? 'border-cyan-500/50 bg-cyan-500/5' : 'border-slate-700'}`}>
              <input type="radio" name="hqVisibility" checked={admin.hqVisibility === opt.val}
                onChange={() => setAdmin(a => ({ ...a, hqVisibility: opt.val }))}
                className="accent-cyan-500" />
              <div>
                <p className="text-xs font-medium text-white">{opt.label}</p>
                <p className="text-xs text-gray-600">{opt.sub}</p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Audience */}
      <div>
        <p className="text-xs text-gray-400 mb-2 font-medium">Target Audience</p>
        <div className="space-y-2">
          {([
            { val: 'both',     label: 'Everyone',                  sub: 'Both students and faculty' },
            { val: 'students', label: 'Students only',             sub: 'Ideal for internships and contributor roles' },
            { val: 'faculty',  label: 'Faculty / Department only', sub: 'For institutional or research posts' },
          ] as const).map(opt => (
            <label key={opt.val} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${admin.hqAudience === opt.val ? 'border-cyan-500/50 bg-cyan-500/5' : 'border-slate-700'}`}>
              <input type="radio" name="hqAudience" checked={admin.hqAudience === opt.val}
                onChange={() => setAdmin(a => ({ ...a, hqAudience: opt.val }))}
                className="accent-cyan-500" />
              <div>
                <p className="text-xs font-medium text-white">{opt.label}</p>
                <p className="text-xs text-gray-600">{opt.sub}</p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* College multiselect */}
      {admin.hqVisibility === 'selected' && (
        <div>
          <p className="text-xs text-gray-400 mb-2 font-medium">
            Select Colleges <span className="text-gray-600">({admin.selectedColleges.length} selected)</span>
          </p>
          <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
            {availableColleges.length === 0 ? (
              <p className="text-xs text-gray-600 p-2">No registered colleges found.</p>
            ) : availableColleges.map(name => (
              <label key={name} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition ${admin.selectedColleges.includes(name) ? 'border-cyan-500/40 bg-cyan-500/5' : 'border-slate-700/50 hover:border-slate-600'}`}>
                <input type="checkbox" checked={admin.selectedColleges.includes(name)}
                  onChange={() => toggleCollege(name)} className="accent-cyan-500 shrink-0" />
                <Building2 size={12} className="text-purple-400 shrink-0" />
                <span className="text-xs text-white truncate">{name}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Optional expiry */}
      <div>
        <label className="block text-xs text-gray-400 mb-1">
          Auto-expire date <span className="text-gray-600">(optional — post is archived after this date)</span>
        </label>
        <input type="datetime-local" className={inputClass}
          value={admin.expiresAt}
          onChange={e => setAdmin(a => ({ ...a, expiresAt: e.target.value }))} />
      </div>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto glass p-8 rounded-2xl">
      <h1 className="text-3xl font-bold text-center mb-2">
        {isSuperAdmin ? 'Publish to CodexCampus' : 'Add Project to Vault'}
      </h1>
      <p className="text-gray-400 text-center mb-8 text-sm">
        {isSuperAdmin
          ? 'Share opportunities, announcements, problem statements or events with students and faculty.'
          : 'Preserve your work for the next generation of students.'}
      </p>

      {error && (
        <div className="mb-6 bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg p-3">{error}</div>
      )}

      <form className="space-y-6" onSubmit={handleSubmit} autoComplete="off">

        {/* ── SuperAdmin: Post Type Selector ──────────────────────────────── */}
        {isSuperAdmin && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
            <p className="text-xs font-semibold text-amber-300 uppercase tracking-wider">SuperAdmin Post Type</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(Object.keys(POST_TYPE_META) as AdminPostState['postType'][]).map(pt => {
                const meta = POST_TYPE_META[pt];
                const active = admin.postType === pt;
                return (
                  <label key={pt} className={`flex flex-col gap-1 p-3 rounded-xl border cursor-pointer transition ${active ? 'border-amber-500/60 bg-amber-500/10' : 'border-slate-700 hover:border-slate-600'}`}>
                    <input type="radio" name="postType" value={pt} checked={active}
                      onChange={() => setAdmin(a => ({ ...a, postType: pt }))}
                      className="sr-only" />
                    <div className="flex items-center gap-1.5">
                      {meta.badge && <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-700/60 ${meta.color}`}>{meta.badge}</span>}
                      <p className="text-xs font-medium text-white">{meta.label}</p>
                    </div>
                    <p className="text-[10px] text-gray-500 leading-tight">{meta.desc}</p>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* ── STUDENT PROJECT (unchanged form) ────────────────────────────── */}
        {admin.postType === 'project' && (
          <>
            {/* Project Type (group/individual) */}
            <div className="space-y-4">
              <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">1. Basic Information</h3>
              <div>
                <label className="block text-sm text-gray-300 mb-1">Project Type</label>
                <select className={inputClass} value={isGroup ? 'group' : 'individual'}
                  onChange={(e) => { const g = e.target.value === 'group'; setIsGroup(g); setForm(f => ({ ...f, isGroupProject: g })); }}>
                  <option value="individual">Individual Project</option>
                  <option value="group">Group Project</option>
                </select>
              </div>

              <div>
                <label className="block text-sm text-gray-300 mb-1">Project Title <span className="text-red-400">*</span></label>
                <input type="text" placeholder="e.g. Smart Library System" className={inputClass} value={form.title} onChange={setField('title')} autoComplete="off" />

                {similarProjects.length > 0 && !dupDismissed && (
                  <div className="mt-3 rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={15} className="text-yellow-400 shrink-0 mt-0.5" />
                        <p className="text-yellow-300 text-sm font-medium">Similar projects already exist in your college's vault</p>
                      </div>
                      <button type="button" onClick={() => setDupDismissed(true)} className="text-gray-500 hover:text-gray-300 transition shrink-0"><X size={14} /></button>
                    </div>
                    <p className="text-gray-400 text-xs mb-3 ml-5">Check these before submitting — you may want to build an improved version instead.</p>
                    <div className="space-y-2 ml-5">
                      {similarProjects.map(p => (
                        <div key={p.id} className="flex items-center justify-between gap-2 bg-slate-800/60 rounded-lg px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-sm text-white font-medium truncate">{p.title}</p>
                            <p className="text-xs text-gray-500">
                              {p.author_name}{p.author_branch ? ` · ${p.author_branch}` : ''}
                              {p.author_grad_year ? ` · ${p.author_grad_year}` : ''}{p.status ? ` · ${p.status}` : ''}
                            </p>
                          </div>
                          <a href={`/project/${p.id}`} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:text-cyan-300 transition shrink-0">
                            <ExternalLink size={13} />
                          </a>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-gray-600 mt-3 ml-5">You can still submit — this is a warning, not a block.</p>
                  </div>
                )}
              </div>

              {isGroup && (
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Team Members Emails (comma separated)</label>
                  <input type="text" placeholder="student1@college.edu, student2@college.edu" className={inputClass} value={form.teamEmails} onChange={setField('teamEmails')} autoComplete="off" />
                  <p className="text-xs text-yellow-500 mt-1">All members must be registered on CodexCampus.</p>
                </div>
              )}

              <div>
                <label className="block text-sm text-gray-300 mb-1">Short Description <span className="text-red-400">*</span></label>
                <textarea rows={3} className={inputClass} placeholder="What does this project do?" value={form.description} onChange={setField('description')} />
              </div>
            </div>

            {/* Technical Details */}
            <div className="space-y-4">
              <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">2. Technical Details</h3>
              <div>
                <label className="block text-sm text-gray-300 mb-1">Tech Stack (comma separated) <span className="text-red-400">*</span></label>
                <input type="text" placeholder="Node.js, MongoDB, React, IoT" className={inputClass} value={form.techStacks} onChange={setField('techStacks')} autoComplete="off" />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1">Project Status</label>
                <select className={inputClass} value={form.status} onChange={setField('status')}>
                  <option value="Handover Ready">Handover Ready</option>
                  <option value="Need Maintainers">Need Improvement</option>
                  <option value="Active FYP">Active FYP</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1">Live Link / Repo (optional)</label>
                <input type="url" placeholder="https://github.com/username/repo" className={inputClass} value={form.liveLink} onChange={setField('liveLink')} autoComplete="off" />
              </div>
            </div>

            {/* Handover Details */}
            <div className="space-y-4">
              <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">3. Handover Details</h3>
              <div>
                <label className="block text-sm text-gray-300 mb-1">Core problem solved</label>
                <textarea rows={3} className={inputClass} placeholder="What problem does this project solve?" value={form.coreProblem} onChange={setField('coreProblem')} />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1">What works (comma separated)</label>
                <input type="text" placeholder="User Auth, Payment Gateway, PDF Export" className={inputClass} value={form.whatWorks} onChange={setField('whatWorks')} autoComplete="off" />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1">Known bugs (comma separated)</label>
                <input type="text" placeholder="Search filter crashes, CSS breaks on mobile" className={inputClass} value={form.knownBugs} onChange={setField('knownBugs')} autoComplete="off" />
              </div>
            </div>

            {/* Faculty Evaluation (students only) */}
            {user.role !== 'superadmin' && (
              <div className="space-y-4">
                <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">
                  4. Faculty Evaluation <span className="ml-2 text-sm font-normal text-gray-500">(optional)</span>
                </h3>
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Faculty Group Code</label>
                  <input
                    type="text"
                    placeholder="e.g. IT29A"
                    maxLength={20}
                    className={inputClass}
                    value={form.evaluationGroupCode}
                    onChange={e => {
                      setField('evaluationGroupCode')(e);
                      setGroupCodeWarning(''); // clear stale warning while typing
                    }}
                    onBlur={async () => {
                      const code = form.evaluationGroupCode.trim();
                      if (!code) { setGroupCodeWarning(''); return; }
                      try {
                        const res = await api.post<{
                          valid: boolean;
                          grad_year?: number;
                          branch?: string;
                        }>('/api/evaluations/groups/validate', { code });
                        if (!res.valid) {
                          setGroupCodeWarning('');
                          return;
                        }
                        const studentGradYear = user.grad_year;
                        if (studentGradYear && res.grad_year && res.grad_year !== studentGradYear) {
                          setGroupCodeWarning(
                            `This code belongs to Batch ${res.grad_year} (${res.branch ?? ''}) but your profile is Batch ${studentGradYear}. ` +
                            `Your project will still be submitted and visible in the department vault — your faculty can claim it once a matching group exists.`
                          );
                        } else {
                          setGroupCodeWarning(''); // valid and batch matches
                        }
                      } catch {
                        setGroupCodeWarning('');
                      }
                    }}
                    autoComplete="off"
                  />
                  {groupCodeWarning && (
                    <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{groupCodeWarning}</span>
                    </div>
                  )}
                  <p className="text-xs text-gray-500 mt-1">
                    Ask your evaluating faculty for this code. Leave blank if you don't have one.
                  </p>
                </div>
              </div>
            )}

            {/* Documentation */}
            <div className="space-y-4">
              <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">
                5. Supporting Document <span className="ml-2 text-sm font-normal text-gray-500">(optional)</span>
              </h3>
              <div>
                <label className="block text-sm text-gray-300 mb-2">
                  Attach a report or presentation
                  <span className="ml-1 text-gray-500 text-xs">(PDF, PPT, PPTX, or .md — max 5 MB)</span>
                </label>
                <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-slate-600 rounded-xl p-6 cursor-pointer hover:border-cyan-500/60 hover:bg-cyan-500/5 transition group">
                  <input type="file" accept=".pdf,.ppt,.pptx,.md" className="hidden" onChange={handleFileChange} />
                  {docFile ? (
                    <div className="text-center">
                      <p className="text-cyan-400 font-medium text-sm">📄 {docFile.name}</p>
                      <p className="text-gray-500 text-xs mt-1">{(docFile.size / 1024).toFixed(1)} KB</p>
                      <p className="text-gray-600 text-xs mt-2">Click to change file</p>
                    </div>
                  ) : (
                    <div className="text-center">
                      <p className="text-gray-400 text-sm group-hover:text-gray-300 transition">Click to upload a file</p>
                      <p className="text-gray-600 text-xs mt-1">PDF · PPT · PPTX · Markdown</p>
                    </div>
                  )}
                </label>
                {docError && <p className="text-red-400 text-xs mt-2">{docError}</p>}
              </div>
            </div>
          </>
        )}

        {/* ── HQ POST ────────────────────────────────────────────────────────── */}
        {admin.postType === 'hq_post' && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">HQ Post Details</h3>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Title <span className="text-red-400">*</span></label>
              <input type="text" placeholder="e.g. Open Internship — CodexCampus Dev Team" className={inputClass}
                value={form.title} onChange={setField('title')} autoComplete="off" />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Description <span className="text-red-400">*</span></label>
              <textarea rows={4} className={inputClass} placeholder="What is this opportunity about?"
                value={form.description} onChange={setField('description')} />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Skills Required <span className="text-gray-500">(optional)</span></label>
              <input type="text" placeholder="React, Python, Machine Learning…" className={inputClass}
                value={admin.skillsRequired} onChange={e => setAdmin(a => ({ ...a, skillsRequired: e.target.value }))} autoComplete="off" />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Roles Needed <span className="text-gray-500">(optional)</span></label>
              <input type="text" placeholder="Frontend Dev, ML Researcher, UI/UX Designer" className={inputClass}
                value={admin.rolesNeeded} onChange={e => setAdmin(a => ({ ...a, rolesNeeded: e.target.value }))} autoComplete="off" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-gray-300 mb-1">Stipend <span className="text-gray-500">(optional)</span></label>
                <input type="text" placeholder="₹5000/month or Unpaid" className={inputClass}
                  value={admin.stipendAmount} onChange={e => setAdmin(a => ({ ...a, stipendAmount: e.target.value }))} autoComplete="off" />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1">Duration <span className="text-gray-500">(optional)</span></label>
                <input type="text" placeholder="3 months" className={inputClass}
                  value={admin.duration} onChange={e => setAdmin(a => ({ ...a, duration: e.target.value }))} autoComplete="off" />
              </div>
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Apply Link / External URL <span className="text-gray-500">(optional)</span></label>
              <input type="url" placeholder="https://…" className={inputClass}
                value={form.liveLink} onChange={setField('liveLink')} autoComplete="off" />
            </div>
            <AudiencePanel />
          </div>
        )}

        {/* ── ANNOUNCEMENT ──────────────────────────────────────────────────── */}
        {admin.postType === 'announcement' && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">Announcement Details</h3>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Title <span className="text-red-400">*</span></label>
              <input type="text" placeholder="e.g. Platform Maintenance on Saturday" className={inputClass}
                value={form.title} onChange={setField('title')} autoComplete="off" />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Message <span className="text-red-400">*</span></label>
              <textarea rows={5} className={inputClass} placeholder="Full announcement text…"
                value={form.description} onChange={setField('description')} />
            </div>
            <AudiencePanel />
          </div>
        )}

        {/* ── NOTICE ────────────────────────────────────────────────────────── */}
        {admin.postType === 'notice' && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">Notice Details</h3>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Title <span className="text-red-400">*</span></label>
              <input type="text" placeholder="e.g. Action Required: Update Your Profile" className={inputClass}
                value={form.title} onChange={setField('title')} autoComplete="off" />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Notice Body <span className="text-red-400">*</span></label>
              <textarea rows={5} className={inputClass} placeholder="Full notice text…"
                value={form.description} onChange={setField('description')} />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Urgency Level</label>
              <div className="flex gap-3">
                {(['info', 'warning', 'critical'] as const).map(u => (
                  <label key={u} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition text-sm capitalize ${admin.urgencyLevel === u ? 'border-cyan-500/50 bg-cyan-500/5 text-white' : 'border-slate-700 text-gray-400'}`}>
                    <input type="radio" name="urgency" value={u} checked={admin.urgencyLevel === u}
                      onChange={() => setAdmin(a => ({ ...a, urgencyLevel: u }))} className="accent-cyan-500" />
                    {u}
                  </label>
                ))}
              </div>
            </div>
            <AudiencePanel />
          </div>
        )}

        {/* ── PROBLEM STATEMENT ─────────────────────────────────────────────── */}
        {admin.postType === 'problem_statement' && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">Problem Statement Details</h3>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Title <span className="text-red-400">*</span></label>
              <input type="text" placeholder="e.g. Build a Smart Attendance System" className={inputClass}
                value={form.title} onChange={setField('title')} autoComplete="off" />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Problem Description <span className="text-red-400">*</span></label>
              <textarea rows={5} className={inputClass} placeholder="Describe the problem clearly — what needs to be solved and why…"
                value={form.description} onChange={setField('description')} />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Skills Required <span className="text-gray-500">(optional)</span></label>
              <input type="text" placeholder="React, Python, IoT…" className={inputClass}
                value={admin.skillsRequired} onChange={e => setAdmin(a => ({ ...a, skillsRequired: e.target.value }))} autoComplete="off" />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Expected Duration <span className="text-gray-500">(optional)</span></label>
              <input type="text" placeholder="e.g. 2 months" className={inputClass}
                value={admin.duration} onChange={e => setAdmin(a => ({ ...a, duration: e.target.value }))} autoComplete="off" />
            </div>
            <AudiencePanel />
          </div>
        )}

        {/* ── HACKATHON ─────────────────────────────────────────────────────── */}
        {admin.postType === 'hackathon' && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">Hackathon Details</h3>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Title <span className="text-red-400">*</span></label>
              <input type="text" placeholder="e.g. CodeFest 2025 — National Hackathon" className={inputClass}
                value={form.title} onChange={setField('title')} autoComplete="off" />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Description <span className="text-red-400">*</span></label>
              <textarea rows={4} className={inputClass} placeholder="About the hackathon, themes, prizes…"
                value={form.description} onChange={setField('description')} />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Registration Link <span className="text-red-400">*</span></label>
              <input type="url" placeholder="https://devfolio.co/…" className={inputClass}
                value={form.liveLink} onChange={setField('liveLink')} autoComplete="off" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-gray-300 mb-1">Registration Deadline <span className="text-gray-500">(optional)</span></label>
                <input type="datetime-local" className={inputClass}
                  value={admin.deadline} onChange={e => setAdmin(a => ({ ...a, deadline: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1">Duration <span className="text-gray-500">(optional)</span></label>
                <input type="text" placeholder="24 hours / 3 days" className={inputClass}
                  value={admin.duration} onChange={e => setAdmin(a => ({ ...a, duration: e.target.value }))} autoComplete="off" />
              </div>
            </div>
            <AudiencePanel />
          </div>
        )}

        <button type="submit" disabled={loading}
          className="w-full mt-8 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold py-4 rounded-xl hover:opacity-90 transition shadow-lg shadow-cyan-500/30 disabled:opacity-50">
          {loading ? 'Submitting…' : admin.postType === 'project' ? 'Submit to Vault' : `Publish ${POST_TYPE_META[admin.postType]?.label || 'Post'}`}
        </button>
      </form>
    </div>
  );
};

export default AddToVault;
