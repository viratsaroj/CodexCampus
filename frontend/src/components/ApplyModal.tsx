import { useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import { api } from '../utils/api';

interface ApplyModalProps {
  postId: number;
  postType: 'hq_post' | 'problem_statement' | 'hackathon';
  postTitle: string;
  onClose: () => void;
}

// Pre-fill from localStorage — read-only fields so no autofill risk
const getStoredUser = () => {
  try {
    const raw = localStorage.getItem('user');
    const u = raw ? JSON.parse(raw) : {};
    return {
      fullName:   u.fullName || u.full_name || '',
      email:      u.email || '',
      collegeName: u.college_name || '',
    };
  } catch { return { fullName: '', email: '', collegeName: '' }; }
};

// Fields that only appear for non-hackathon types
const FULL_FIELDS_TYPES = new Set<ApplyModalProps['postType']>(['hq_post', 'problem_statement']);

const ApplyModal = ({ postId, postType, postTitle, onClose }: ApplyModalProps) => {
  const stored = getStoredUser();
  const showFullFields = FULL_FIELDS_TYPES.has(postType);

  const [mobile, setMobile]       = useState('');
  const [year, setYear]           = useState('');
  const [linkedin, setLinkedin]   = useState('');
  const [github, setGithub]       = useState('');
  const [resume, setResume]       = useState('');
  const [message, setMessage]     = useState('');
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [success, setSuccess]     = useState(false);

  const handleClose = () => {
    // Full state reset before closing — no stale data leaks
    setMobile(''); setYear(''); setLinkedin(''); setGithub('');
    setResume(''); setMessage(''); setLoading(false); setError(''); setSuccess(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!mobile.trim()) { setError('Mobile number is required.'); return; }
    if (!year) { setError('Please select your current year.'); return; }

    setLoading(true);
    setError('');
    try {
      const body: Record<string, string> = {
        applicantName:  stored.fullName,
        applicantEmail: stored.email,
        collegeName:    stored.collegeName,
        applicantMobile: mobile.trim(),
        currentYear:    year,
      };
      if (showFullFields) {
        if (linkedin.trim()) body.linkedinUrl = linkedin.trim();
        if (github.trim())   body.githubUrl   = github.trim();
        if (resume.trim())   body.resumeLink  = resume.trim();
        if (message.trim())  body.message     = message.trim();
      }

      const res = await api.post<{ error?: string; message?: string }>(
        `/api/projects/${postId}/apply`,
        body
      );
      if (res.error) throw new Error(res.error);
      setSuccess(true);
      setTimeout(() => handleClose(), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full bg-slate-800/50 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:ring-2 focus:ring-cyan-500 outline-none placeholder-gray-500 transition';
  const readOnlyClass = 'w-full bg-slate-900/50 border border-slate-700/50 rounded-lg p-2.5 text-gray-400 text-sm cursor-default select-none';

  return (
    /* Overlay — fixed, no overflow:hidden on body, no scrollY manipulation */
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto py-8 px-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
    >
      <div className="glass rounded-2xl w-full max-w-lg p-6 relative my-auto">
        {/* Close button */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 text-gray-500 hover:text-white transition"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        {success ? (
          <div className="text-center py-8 space-y-3">
            <CheckCircle2 size={40} className="text-emerald-400 mx-auto" />
            <p className="text-white font-semibold text-lg">Application Submitted!</p>
            <p className="text-gray-400 text-sm">We'll review it and get back to you.</p>
          </div>
        ) : (
          <>
            <div className="mb-5">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Apply Now</p>
              <h2 className="text-base font-semibold text-white leading-snug">{postTitle}</h2>
            </div>

            {error && (
              <div className="mb-4 bg-red-500/10 border border-red-500/30 text-red-300 text-xs rounded-lg p-3">{error}</div>
            )}

            <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3">
              {/* Read-only pre-filled fields */}
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Full Name</label>
                  <div className={readOnlyClass}>{stored.fullName || '—'}</div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Email</label>
                    <div className={readOnlyClass + ' truncate'}>{stored.email || '—'}</div>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">College</label>
                    <div className={readOnlyClass + ' truncate'}>{stored.collegeName || '—'}</div>
                  </div>
                </div>
              </div>

              {/* User-editable fields */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Mobile <span className="text-red-400">*</span></label>
                  <input
                    type="tel"
                    placeholder="10-digit number"
                    className={inputClass}
                    value={mobile}
                    onChange={e => setMobile(e.target.value)}
                    autoComplete="off"
                    maxLength={15}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Current Year <span className="text-red-400">*</span></label>
                  <select className={inputClass} value={year} onChange={e => setYear(e.target.value)}>
                    <option value="">Select…</option>
                    {['1st', '2nd', '3rd', '4th', 'Final', 'Alumni'].map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Full-fields only for HQ and Problem Statement */}
              {showFullFields && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">LinkedIn URL <span className="text-gray-600">(optional)</span></label>
                      <input type="url" placeholder="https://linkedin.com/in/…" className={inputClass}
                        value={linkedin} onChange={e => setLinkedin(e.target.value)} autoComplete="off" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">GitHub URL <span className="text-gray-600">(optional)</span></label>
                      <input type="url" placeholder="https://github.com/…" className={inputClass}
                        value={github} onChange={e => setGithub(e.target.value)} autoComplete="off" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Resume Link <span className="text-gray-600">(optional — Google Drive, Notion, etc.)</span></label>
                    <input type="url" placeholder="https://…" className={inputClass}
                      value={resume} onChange={e => setResume(e.target.value)} autoComplete="off" />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Message <span className="text-gray-600">(optional)</span></label>
                    <textarea rows={3} placeholder="Why are you interested? What can you contribute?"
                      className={inputClass} value={message} onChange={e => setMessage(e.target.value)} />
                  </div>
                </>
              )}

              {/* Hackathon — minimal, just mobile + year */}
              {postType === 'hackathon' && (
                <p className="text-xs text-gray-600 italic">
                  Quick registration — just your contact details are needed.
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 py-2.5 rounded-xl border border-slate-700 text-gray-400 hover:text-white text-sm transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-semibold transition hover:opacity-90 disabled:opacity-50"
                >
                  {loading ? 'Submitting…' : 'Apply Now'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default ApplyModal;
