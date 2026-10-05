import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ExternalLink, X, Building2 } from 'lucide-react';
import { api } from '../utils/api';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const getUser = (): { college_name?: string; role?: string } => {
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

interface HqFormState {
  isHqPost: boolean;
  isProblemStmt: boolean;
  hqVisibility: 'public' | 'selected' | 'private';
  hqAudience: 'both' | 'students' | 'faculty';
  skillsRequired: string;
  rolesNeeded: string;
  stipendAmount: string;
  duration: string;
  selectedColleges: string[];
}

const AddToVault = () => {
  const navigate = useNavigate();
  const user = getUser();
  const isSuperAdmin = user.role === 'superadmin';

  const [isGroup, setIsGroup]   = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [success, setSuccess]   = useState(false);
  const [docFile, setDocFile]   = useState<File | null>(null);
  const [docError, setDocError] = useState('');

  // Duplicate detection
  const [similarProjects, setSimilarProjects] = useState<SimilarProject[]>([]);
  const [dupDismissed, setDupDismissed]       = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Base form
  const [form, setForm] = useState<FormState>({
    title: '', description: '', coreProblem: '', whatWorks: '',
    knownBugs: '', status: 'Handover Ready', liveLink: '',
    isGroupProject: false, teamEmails: '', techStacks: '',
    evaluationGroupCode: '',
  });

  // HQ-only form (superadmin only)
  const [hq, setHq] = useState<HqFormState>({
    isHqPost: false, isProblemStmt: false,
    hqVisibility: 'public', hqAudience: 'both',
    skillsRequired: '', rolesNeeded: '', stipendAmount: '', duration: '',
    selectedColleges: [],
  });
  const [availableColleges, setAvailableColleges] = useState<string[]>([]);

  // Fetch registered colleges for the college multiselect (superadmin only)
  useEffect(() => {
    if (!isSuperAdmin) return;
    api.get<{ colleges: { college_name: string }[] }>('/api/admin/colleges')
      .then(d => setAvailableColleges((d.colleges || []).map(c => c.college_name)))
      .catch(() => {});
  }, [isSuperAdmin]);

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
    setHq(h => ({
      ...h,
      selectedColleges: h.selectedColleges.includes(name)
        ? h.selectedColleges.filter(c => c !== name)
        : [...h.selectedColleges, name],
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.title || !form.description || !form.techStacks) {
      setError('Project title, description and tech stack are required.');
      return;
    }
    if (hq.isHqPost && hq.hqVisibility === 'selected' && hq.selectedColleges.length === 0) {
      setError('Please select at least one college for "Selected Colleges" visibility.');
      return;
    }
    setLoading(true); setError('');
    try {
      const techStacksArr = form.techStacks.split(',').map(t => t.trim()).filter(Boolean);
      const teamEmailsArr = isGroup ? form.teamEmails.split(',').map(e => e.trim()).filter(Boolean) : [];

      const fd = new FormData();
      fd.append('title',          form.title.trim());
      fd.append('description',    form.description.trim());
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

      // HQ-only fields
      if (isSuperAdmin && hq.isHqPost) {
        fd.append('isHqPost',        'true');
        fd.append('hqVisibility',    hq.hqVisibility);
        fd.append('hqAudience',      hq.hqAudience);
        fd.append('isProblemStmt',   String(hq.isProblemStmt));
        fd.append('skillsRequired',  hq.skillsRequired.trim());
        fd.append('rolesNeeded',     hq.rolesNeeded.trim());
        fd.append('stipendAmount',   hq.stipendAmount.trim());
        fd.append('duration',        hq.duration.trim());
        if (hq.hqVisibility === 'selected') {
          fd.append('hqColleges', JSON.stringify(hq.selectedColleges));
        }
      }

      const data = await api.postForm<{ error?: string }>('/api/projects', fd);
      if (data.error) throw new Error(data.error);
      setSuccess(true);
      setTimeout(() => navigate('/dashboard?tab=handovers'), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit project. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full bg-slate-800/50 border border-slate-700 rounded-lg p-3 text-white focus:ring-2 focus:ring-cyan-500 outline-none placeholder-gray-500 transition';

  if (success) {
    return (
      <div className="max-w-2xl mx-auto glass p-12 rounded-2xl text-center space-y-4">
        <div className="text-5xl">🎉</div>
        <h2 className="text-2xl font-bold text-cyan-400">
          {hq.isHqPost ? 'CodexCampusHQ Post Published!' : 'Project Added to Vault!'}
        </h2>
        <p className="text-gray-400">Redirecting you to your dashboard...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto glass p-8 rounded-2xl">
      <h1 className="text-3xl font-bold text-center mb-2">
        {isSuperAdmin ? 'Publish to CodexCampus' : 'Add Project to Vault'}
      </h1>
      <p className="text-gray-400 text-center mb-8 text-sm">
        {isSuperAdmin
          ? 'Share opportunities, problem statements or announcements with students and faculty.'
          : 'Preserve your work for the next generation of students.'}
      </p>

      {error && (
        <div className="mb-6 bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg p-3">{error}</div>
      )}

      <form className="space-y-6" onSubmit={handleSubmit}>

        {/* ── SuperAdmin: HQ Post toggle ───────────────────────────────────── */}
        {isSuperAdmin && (
          <div className={`rounded-xl border p-4 space-y-4 transition ${hq.isHqPost ? 'border-cyan-500/40 bg-cyan-500/5' : 'border-slate-700 bg-slate-800/20'}`}>
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={hq.isHqPost}
                onChange={e => setHq(h => ({ ...h, isHqPost: e.target.checked }))}
                className="w-4 h-4 rounded accent-cyan-500" />
              <div>
                <p className="text-sm font-semibold text-white">Publish as CodexCampusHQ Post</p>
                <p className="text-xs text-gray-500 mt-0.5">Appears pinned on Explore with a <span className="text-cyan-400">CodexCampusHQ</span> badge visible to all or selected colleges</p>
              </div>
            </label>

            {hq.isHqPost && (
              <div className="space-y-4 pt-2 border-t border-slate-700">

                {/* Post type */}
                <div>
                  <p className="text-xs text-gray-400 mb-2 font-medium">Post Type</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { val: false, label: 'General HQ Post', sub: 'Just shown with HQ badge' },
                      { val: true,  label: 'Problem Statement / Need Contributors', sub: 'Enables contribution request form' },
                    ].map(opt => (
                      <label key={String(opt.val)} className={`flex items-start gap-2 p-3 rounded-xl border cursor-pointer transition ${hq.isProblemStmt === opt.val ? 'border-cyan-500/50 bg-cyan-500/5' : 'border-slate-700'}`}>
                        <input type="radio" name="hqType" checked={hq.isProblemStmt === opt.val}
                          onChange={() => setHq(h => ({ ...h, isProblemStmt: opt.val }))}
                          className="mt-0.5 accent-cyan-500" />
                        <div>
                          <p className="text-xs font-medium text-white">{opt.label}</p>
                          <p className="text-xs text-gray-600 mt-0.5">{opt.sub}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Problem-statement-only fields */}
                {hq.isProblemStmt && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Skills Required</label>
                      <input type="text" placeholder="React, Python, Machine Learning…" className={inputClass}
                        value={hq.skillsRequired} onChange={e => setHq(h => ({ ...h, skillsRequired: e.target.value }))} />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Roles Needed (comma separated)</label>
                      <input type="text" placeholder="Frontend Dev, ML Researcher, UI/UX Designer" className={inputClass}
                        value={hq.rolesNeeded} onChange={e => setHq(h => ({ ...h, rolesNeeded: e.target.value }))} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-gray-400 mb-1">
                          Stipend <span className="text-gray-600">(leave blank if unpaid)</span>
                        </label>
                        <input type="text" placeholder="₹5000/month" className={inputClass}
                          value={hq.stipendAmount} onChange={e => setHq(h => ({ ...h, stipendAmount: e.target.value }))} />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-400 mb-1">Duration</label>
                        <input type="text" placeholder="3 months" className={inputClass}
                          value={hq.duration} onChange={e => setHq(h => ({ ...h, duration: e.target.value }))} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Visibility */}
                <div>
                  <p className="text-xs text-gray-400 mb-2 font-medium">Visibility</p>
                  <div className="space-y-2">
                    {([
                      { val: 'public',   label: 'Public',             sub: 'Visible to all registered users' },
                      { val: 'selected', label: 'Selected Colleges',  sub: 'Only students/faculty from colleges you choose' },
                      { val: 'private',  label: 'Private (Draft)',     sub: 'Only visible to you' },
                    ] as const).map(opt => (
                      <label key={opt.val} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${hq.hqVisibility === opt.val ? 'border-cyan-500/50 bg-cyan-500/5' : 'border-slate-700'}`}>
                        <input type="radio" name="hqVisibility" checked={hq.hqVisibility === opt.val}
                          onChange={() => setHq(h => ({ ...h, hqVisibility: opt.val }))}
                          className="accent-cyan-500" />
                        <div>
                          <p className="text-xs font-medium text-white">{opt.label}</p>
                          <p className="text-xs text-gray-600">{opt.sub}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Audience selector */}
                <div>
                  <p className="text-xs text-gray-400 mb-2 font-medium">Who can see this post?</p>
                  <div className="space-y-2">
                    {([
                      { val: 'both',     label: 'Everyone',             sub: 'Both students and faculty from eligible colleges' },
                      { val: 'students', label: 'Students only',        sub: 'Only students — ideal for internships and contributor roles' },
                      { val: 'faculty',  label: 'Faculty / Department only', sub: 'Only faculty accounts — for institutional or research posts' },
                    ] as const).map(opt => (
                      <label key={opt.val} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${hq.hqAudience === opt.val ? 'border-cyan-500/50 bg-cyan-500/5' : 'border-slate-700'}`}>
                        <input type="radio" name="hqAudience" checked={hq.hqAudience === opt.val}
                          onChange={() => setHq(h => ({ ...h, hqAudience: opt.val }))}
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
                {hq.hqVisibility === 'selected' && (
                  <div>
                    <p className="text-xs text-gray-400 mb-2 font-medium">
                      Select Colleges <span className="text-gray-600">({hq.selectedColleges.length} selected)</span>
                    </p>
                    <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                      {availableColleges.length === 0 ? (
                        <p className="text-xs text-gray-600 p-2">No registered colleges found.</p>
                      ) : availableColleges.map(name => (
                        <label key={name} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition ${hq.selectedColleges.includes(name) ? 'border-cyan-500/40 bg-cyan-500/5' : 'border-slate-700/50 hover:border-slate-600'}`}>
                          <input type="checkbox" checked={hq.selectedColleges.includes(name)}
                            onChange={() => toggleCollege(name)} className="accent-cyan-500 shrink-0" />
                          <Building2 size={12} className="text-purple-400 shrink-0" />
                          <span className="text-xs text-white truncate">{name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 1. Basic Information */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">1. Basic Information</h3>

          {/* Project Type — hidden for HQ posts (not a student group project) */}
          {!hq.isHqPost && (
            <div>
              <label className="block text-sm text-gray-300 mb-1">Project Type</label>
              <select className={inputClass} value={isGroup ? 'group' : 'individual'}
                onChange={(e) => { const g = e.target.value === 'group'; setIsGroup(g); setForm(f => ({ ...f, isGroupProject: g })); }}>
                <option value="individual">Individual Project</option>
                <option value="group">Group Project</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm text-gray-300 mb-1">Project Title <span className="text-red-400">*</span></label>
            <input type="text" placeholder="e.g. Smart Library System" className={inputClass} value={form.title} onChange={setField('title')} />

            {similarProjects.length > 0 && !dupDismissed && (
              <div className="mt-3 rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={15} className="text-yellow-400 shrink-0 mt-0.5" />
                    <p className="text-yellow-300 text-sm font-medium">Similar projects already exist in your college's vault</p>
                  </div>
                  <button onClick={() => setDupDismissed(true)} className="text-gray-500 hover:text-gray-300 transition shrink-0"><X size={14} /></button>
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
              <input type="text" placeholder="student1@college.edu, student2@college.edu" className={inputClass} value={form.teamEmails} onChange={setField('teamEmails')} />
              <p className="text-xs text-yellow-500 mt-1">All members must be registered on CodexCampus.</p>
            </div>
          )}

          <div>
            <label className="block text-sm text-gray-300 mb-1">Short Description <span className="text-red-400">*</span></label>
            <textarea rows={3} className={inputClass} placeholder="What does this project do?" value={form.description} onChange={setField('description')} />
          </div>
        </div>

        {/* 2. Technical Details */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">2. Technical Details</h3>
          <div>
            <label className="block text-sm text-gray-300 mb-1">Tech Stack (comma separated) <span className="text-red-400">*</span></label>
            <input type="text" placeholder="Node.js, MongoDB, React, IoT" className={inputClass} value={form.techStacks} onChange={setField('techStacks')} />
          </div>
          <div>
            <label className="block text-sm text-gray-300 mb-1">Project Status</label>
            <select className={inputClass} value={form.status} onChange={setField('status')}>
              <option value="Handover Ready">Handover Ready</option>
              <option value="Need Maintainers">Need Maintainers</option>
              <option value="Active FYP">Active FYP</option>
              {isSuperAdmin && <option value="Problem Statement">Problem Statement</option>}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-300 mb-1">Live Link / Repo (optional)</label>
            <input type="url" placeholder="https://github.com/username/repo" className={inputClass} value={form.liveLink} onChange={setField('liveLink')} />
          </div>
        </div>

        {/* 3. Handover Details — hidden for HQ posts (not a student handover) */}
        {!hq.isHqPost && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">3. Handover Details</h3>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Core problem solved</label>
              <textarea rows={3} className={inputClass} placeholder="What problem does this project solve?" value={form.coreProblem} onChange={setField('coreProblem')} />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">What works (comma separated)</label>
              <input type="text" placeholder="User Auth, Payment Gateway, PDF Export" className={inputClass} value={form.whatWorks} onChange={setField('whatWorks')} />
            </div>
            <div>
              <label className="block text-sm text-gray-300 mb-1">Known bugs (comma separated)</label>
              <input type="text" placeholder="Search filter crashes, CSS breaks on mobile" className={inputClass} value={form.knownBugs} onChange={setField('knownBugs')} />
            </div>
          </div>
        )}

        {/* Faculty Evaluation Code — students only, not shown on HQ posts */}
        {!hq.isHqPost && user.role !== 'superadmin' && (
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
                onChange={setField('evaluationGroupCode')}
              />
              <p className="text-xs text-gray-500 mt-1">
                Ask your evaluating faculty for this code. Leave blank if you don't have one — you can still submit.
              </p>
            </div>
          </div>
        )}

        {/* Documentation — section number adapts based on whether Handover Details is shown */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">
            {hq.isHqPost ? '3.' : '5.'} Supporting Document <span className="ml-2 text-sm font-normal text-gray-500">(optional)</span>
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

        <button type="submit" disabled={loading}
          className="w-full mt-8 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold py-4 rounded-xl hover:opacity-90 transition shadow-lg shadow-cyan-500/30 disabled:opacity-50">
          {loading
            ? 'Submitting…'
            : hq.isHqPost
              ? `Publish CodexCampusHQ Post (${hq.hqVisibility})`
              : 'Submit to Vault'}
        </button>
      </form>
    </div>
  );
};

export default AddToVault;
