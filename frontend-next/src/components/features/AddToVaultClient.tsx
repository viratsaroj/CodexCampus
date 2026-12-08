'use client';
// ================================================================
// AddToVaultClient — Next.js port of AddToVault
// ================================================================
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getValidToken } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { DEPARTMENTS } from '@/lib/departments';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_GROUP_MEMBERS = 4;
const STATUS_OPTIONS = ['Handover Ready', 'Need Maintainers', 'Active FYP'];

interface FormState {
  title: string; description: string; coreProblem: string;
  whatWorks: string; knownBugs: string; status: string;
  liveLink: string; isGroupProject: boolean; teamEmails: string; techStacks: string;
}

const INITIAL_FORM: FormState = {
  title: '', description: '', coreProblem: '',
  whatWorks: '', knownBugs: '', status: 'Handover Ready',
  liveLink: '', isGroupProject: false, teamEmails: '', techStacks: '',
};

export function AddToVaultClient() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuthStore();
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [profileBanner, setProfileBanner] = useState(false);

  if (!isAuthenticated && !getValidToken()) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
      router.push('/');
    }
    return null;
  }

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) { setError('File must be under 5 MB'); return; }
    setDocFile(file);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Project title is required'); return; }
    if (!form.description.trim()) { setError('Description is required'); return; }

    setLoading(true); setError('');
    try {
      const techStacksArray = form.techStacks.split(',').map((t) => t.trim()).filter(Boolean);
      const teamEmailsArray = form.teamEmails.split(',').map((t) => t.trim()).filter(Boolean);

      let data;
      if (docFile) {
        const fd = new FormData();
        fd.append('title', form.title.trim());
        fd.append('description', form.description.trim());
        fd.append('coreProblem', form.coreProblem.trim());
        fd.append('whatWorks', form.whatWorks.trim());
        fd.append('knownBugs', form.knownBugs.trim());
        fd.append('status', form.status);
        fd.append('liveLink', form.liveLink.trim());
        fd.append('isGroupProject', String(form.isGroupProject));
        fd.append('techStacks', JSON.stringify(techStacksArray));
        fd.append('teamEmails', JSON.stringify(teamEmailsArray));
        fd.append('docFile', docFile);
        data = await api.postForm('/api/projects', fd);
      } else {
        data = await api.post('/api/projects', {
          title: form.title.trim(), description: form.description.trim(),
          coreProblem: form.coreProblem.trim(), whatWorks: form.whatWorks.trim(),
          knownBugs: form.knownBugs.trim(), status: form.status,
          liveLink: form.liveLink.trim(), isGroupProject: form.isGroupProject,
          techStacks: techStacksArray, teamEmails: teamEmailsArray,
        });
      }

      setSuccess(true);
      setTimeout(() => router.push('/dashboard?tab=handovers'), 1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to submit project';
      if (msg === 'PROFILE_INCOMPLETE') {
        setProfileBanner(true);
      } else {
        setError(msg);
      }
    } finally { setLoading(false); }
  };

  const inputClass = 'w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm';

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center space-y-4">
        <div className="text-5xl" aria-hidden="true">🎉</div>
        <h2 className="text-2xl font-bold text-cyan-400">Project Added!</h2>
        <p className="text-gray-400">Your project is now in the vault. Redirecting to dashboard...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8 py-4">
      <div>
        <h1 className="text-3xl font-extrabold text-white mb-2">Add to Vault</h1>
        <p className="text-gray-400 text-sm">Preserve your project so the next generation can find it, learn from it, and build on it.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {profileBanner && (
          <div className="flex items-start gap-3 rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm text-yellow-300">
            <span className="mt-0.5 flex-shrink-0">⚠</span>
            <span className="flex-1">Your profile is incomplete. Please complete your profile to submit group projects.</span>
            <div className="flex items-center gap-3 flex-shrink-0">
              <a href="/dashboard?tab=profile" className="underline font-semibold hover:text-yellow-200 transition whitespace-nowrap">Complete Profile →</a>
              <button type="button" onClick={() => setProfileBanner(false)} className="text-yellow-500 hover:text-yellow-300 transition text-lg leading-none" aria-label="Dismiss">×</button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg p-3">{error}</p>}

        {/* Basic Info */}
        <section className="glass rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-cyan-400">1. Basic Information</h2>
          <div>
            <label htmlFor="title" className="block text-sm text-gray-400 mb-1">Project Title <span className="text-red-400">*</span></label>
            <input id="title" type="text" placeholder="e.g. Campus Blood Bank Management System" value={form.title} onChange={set('title')} className={inputClass} required />
          </div>
          <div>
            <label htmlFor="description" className="block text-sm text-gray-400 mb-1">Description <span className="text-red-400">*</span></label>
            <textarea id="description" rows={3} placeholder="What does your project do? Who is it for?" value={form.description} onChange={set('description')} className={inputClass} required />
          </div>
          <div>
            <label htmlFor="status" className="block text-sm text-gray-400 mb-1">Status</label>
            <select id="status" value={form.status} onChange={set('status')} className={inputClass}>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="liveLink" className="block text-sm text-gray-400 mb-1">Live Demo URL (optional)</label>
            <input id="liveLink" type="url" placeholder="https://your-project.vercel.app" value={form.liveLink} onChange={set('liveLink')} className={inputClass} />
          </div>
        </section>

        {/* Tech Details */}
        <section className="glass rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-blue-400">2. Technical Details</h2>
          <div>
            <label htmlFor="techStacks" className="block text-sm text-gray-400 mb-1">Tech Stack (comma-separated)</label>
            <input id="techStacks" type="text" placeholder="React, Node.js, PostgreSQL, Tailwind CSS" value={form.techStacks} onChange={set('techStacks')} className={inputClass} />
          </div>
          <div>
            <label htmlFor="coreProblem" className="block text-sm text-gray-400 mb-1">Core Problem Solved</label>
            <textarea id="coreProblem" rows={2} placeholder="What problem does this project solve?" value={form.coreProblem} onChange={set('coreProblem')} className={inputClass} />
          </div>
        </section>

        {/* Handover Notes */}
        <section className="glass rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-emerald-400">3. Handover Notes</h2>
          <div>
            <label htmlFor="whatWorks" className="block text-sm text-gray-400 mb-1">What Works</label>
            <textarea id="whatWorks" rows={3} placeholder="List the features that are fully working and tested." value={form.whatWorks} onChange={set('whatWorks')} className={inputClass} />
          </div>
          <div>
            <label htmlFor="knownBugs" className="block text-sm text-gray-400 mb-1">Known Bugs / Incomplete Features</label>
            <textarea id="knownBugs" rows={3} placeholder="Be honest — what breaks? What was left unfinished?" value={form.knownBugs} onChange={set('knownBugs')} className={inputClass} />
          </div>
        </section>

        {/* Team */}
        <section className="glass rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-purple-400">4. Team (optional)</h2>
          <div className="flex items-center gap-3">
            <input id="isGroup" type="checkbox" checked={form.isGroupProject} onChange={(e) => setForm((f) => ({ ...f, isGroupProject: e.target.checked }))} className="accent-purple-500 w-4 h-4" />
            <label htmlFor="isGroup" className="text-sm text-gray-300">This is a group project</label>
          </div>
          {form.isGroupProject && (() => {
            const gradYear = user?.grad_year ?? 0;
            if (gradYear >= 3) {
              const additionalEmails = form.teamEmails.split(',').map((e) => e.trim()).filter(Boolean);
              const totalMembers = additionalEmails.length + 1; // +1 for lead
              const isFull = additionalEmails.length >= MAX_GROUP_MEMBERS - 1;
              const countColor = isFull ? 'text-amber-400' : 'text-emerald-400';
              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label htmlFor="teamEmails" className="block text-sm text-gray-400">Team Member Emails (comma-separated)</label>
                    <span className={`text-xs font-semibold ${countColor}`}>{totalMembers}/{MAX_GROUP_MEMBERS} members</span>
                  </div>
                  <input
                    id="teamEmails"
                    type="text"
                    placeholder="teammate1@college.edu, teammate2@college.edu"
                    value={form.teamEmails}
                    onChange={set('teamEmails')}
                    disabled={isFull}
                    className={`${inputClass} ${isFull ? 'opacity-50 cursor-not-allowed' : ''}`}
                  />
                  {isFull && (
                    <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                      Group is full — maximum {MAX_GROUP_MEMBERS} members reached.
                    </p>
                  )}
                </div>
              );
            }
            // 2nd year: original form, no changes
            return (
              <div>
                <label htmlFor="teamEmails" className="block text-sm text-gray-400 mb-1">Team Member Emails (comma-separated)</label>
                <input id="teamEmails" type="text" placeholder="teammate1@college.edu, teammate2@college.edu" value={form.teamEmails} onChange={set('teamEmails')} className={inputClass} />
              </div>
            );
          })()}
        </section>

        {/* Document Upload */}
        <section className="glass rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-gray-300">5. Project Document (optional)</h2>
          <p className="text-gray-500 text-xs">Upload a PDF, PPT, PPTX, or Markdown file (max 5 MB). Your report becomes accessible to logged-in users.</p>
          <div>
            <label htmlFor="docFile" className="block text-sm text-gray-400 mb-1">Upload File</label>
            <input id="docFile" type="file" accept=".pdf,.ppt,.pptx,.md" onChange={handleFileChange} className="w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-cyan-500/20 file:text-cyan-300 hover:file:bg-cyan-500/40 transition" />
            {docFile && <p className="text-xs text-gray-500 mt-1">{docFile.name} ({(docFile.size / 1024 / 1024).toFixed(2)} MB)</p>}
          </div>
        </section>

        {user && (user.grad_year === null || user.grad_year === undefined || Number(user.grad_year) < 3) && (
          <p className="text-xs text-gray-500 text-center">💡 Complete your profile for better visibility in the faculty directory.</p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold text-lg hover:opacity-90 transition disabled:opacity-50"
        >
          {loading ? 'Adding to Vault...' : '🔒 Preserve My Project'}
        </button>
      </form>
    </div>
  );
}
