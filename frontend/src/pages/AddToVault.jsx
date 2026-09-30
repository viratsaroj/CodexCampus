import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const AddToVault = () => {
  const navigate = useNavigate();
  const [isGroup, setIsGroup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [docFile, setDocFile] = useState(null);
  const [docError, setDocError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    coreProblem: '',
    whatWorks: '',
    knownBugs: '',
    status: 'Handover Ready',
    liveLink: '',
    isGroupProject: false,
    teamEmails: '',
    techStacks: '',
  });

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleFileChange = (e) => {
    const file = e.target.files[0];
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.description || !form.techStacks) {
      setError('Project title, description and tech stack are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const techStacksArr = form.techStacks.split(',').map((t) => t.trim()).filter(Boolean);
      const teamEmailsArr = isGroup
        ? form.teamEmails.split(',').map((e) => e.trim()).filter(Boolean)
        : [];

      // Build FormData so we can include the optional file
      const fd = new FormData();
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('coreProblem', form.coreProblem.trim());
      fd.append('whatWorks', form.whatWorks.trim());
      fd.append('knownBugs', form.knownBugs.trim());
      fd.append('status', form.status);
      fd.append('liveLink', form.liveLink.trim());
      fd.append('isGroupProject', String(isGroup));
      fd.append('techStacks', JSON.stringify(techStacksArr));
      fd.append('teamEmails', JSON.stringify(teamEmailsArr));
      if (docFile) fd.append('docFile', docFile);

      const data = await api.postForm('/api/projects', fd);
      if (data.error) throw new Error(data.error);

      setSuccess(true);
      setTimeout(() => navigate('/dashboard?tab=handovers'), 1800);
    } catch (err) {
      setError(err.message || 'Failed to submit project. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full bg-slate-800/50 border border-slate-700 rounded-lg p-3 text-white focus:ring-2 focus:ring-cyan-500 outline-none placeholder-gray-500 transition';

  if (success) {
    return (
      <div className="max-w-2xl mx-auto glass p-12 rounded-2xl text-center space-y-4">
        <div className="text-5xl">🎉</div>
        <h2 className="text-2xl font-bold text-cyan-400">Project Added to Vault!</h2>
        <p className="text-gray-400">Redirecting you to your dashboard...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto glass p-8 rounded-2xl">
      <h1 className="text-3xl font-bold text-center mb-2">Add Project to Vault</h1>
      <p className="text-gray-400 text-center mb-8 text-sm">Preserve your work for the next generation of students.</p>

      {error && (
        <div className="mb-6 bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-lg p-3">
          {error}
        </div>
      )}

      <form className="space-y-6" onSubmit={handleSubmit}>

        {/* 1. Basic Information */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">1. Basic Information</h3>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Project Type</label>
            <select
              className={inputClass}
              value={isGroup ? 'group' : 'individual'}
              onChange={(e) => {
                const g = e.target.value === 'group';
                setIsGroup(g);
                setForm((f) => ({ ...f, isGroupProject: g }));
              }}
            >
              <option value="individual">Individual Project</option>
              <option value="group">Group Project</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Project Title <span className="text-red-400">*</span></label>
            <input type="text" placeholder="e.g. Smart Library System" className={inputClass} value={form.title} onChange={set('title')} />
          </div>

          {isGroup && (
            <div>
              <label className="block text-sm text-gray-300 mb-1">Team Members Emails (comma separated)</label>
              <input type="text" placeholder="student1@college.edu, student2@college.edu" className={inputClass} value={form.teamEmails} onChange={set('teamEmails')} />
              <p className="text-xs text-yellow-500 mt-1">All members must be registered on CodexCampus.</p>
            </div>
          )}

          <div>
            <label className="block text-sm text-gray-300 mb-1">Short Description <span className="text-red-400">*</span></label>
            <textarea rows="3" className={inputClass} placeholder="What does this project do?" value={form.description} onChange={set('description')} />
          </div>
        </div>

        {/* 2. Technical Details */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">2. Technical Details</h3>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Tech Stack (comma separated) <span className="text-red-400">*</span></label>
            <input type="text" placeholder="Node.js, MongoDB, React, IoT" className={inputClass} value={form.techStacks} onChange={set('techStacks')} />
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Project Status</label>
            <select className={inputClass} value={form.status} onChange={set('status')}>
              <option value="Handover Ready">Handover Ready</option>
              <option value="Need Maintainers">Need Maintainers</option>
              <option value="Active FYP">Active</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Live Link / Repo (optional)</label>
            <input type="url" placeholder="https://github.com/username/repo" className={inputClass} value={form.liveLink} onChange={set('liveLink')} />
          </div>
        </div>

        {/* 3. Handover Details */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">3. Handover Details</h3>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Core problem solved</label>
            <textarea rows="3" className={inputClass} placeholder="What problem does this project solve?" value={form.coreProblem} onChange={set('coreProblem')} />
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-1">What works (comma separated)</label>
            <input type="text" placeholder="User Auth, Payment Gateway, PDF Export" className={inputClass} value={form.whatWorks} onChange={set('whatWorks')} />
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Known bugs (comma separated)</label>
            <input type="text" placeholder="Search filter crashes, CSS breaks on mobile" className={inputClass} value={form.knownBugs} onChange={set('knownBugs')} />
          </div>
        </div>

        {/* 4. Project Documentation */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold border-b border-slate-700 pb-2">
            4. Project Documentation
            <span className="ml-2 text-sm font-normal text-gray-500">(optional)</span>
          </h3>

          <div>
            <label className="block text-sm text-gray-300 mb-2">
              Attach a report or presentation
              <span className="ml-1 text-gray-500 text-xs">(PDF, PPT, PPTX, or .md — max 5 MB)</span>
            </label>

            <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-slate-600 rounded-xl p-6 cursor-pointer hover:border-cyan-500/60 hover:bg-cyan-500/5 transition group">
              <input
                type="file"
                accept=".pdf,.ppt,.pptx,.md"
                className="hidden"
                onChange={handleFileChange}
              />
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

            {docError && (
              <p className="text-red-400 text-xs mt-2">{docError}</p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-8 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold py-4 rounded-xl hover:opacity-90 transition shadow-lg shadow-cyan-500/30 disabled:opacity-50"
        >
          {loading ? 'Submitting...' : 'Submit to Vault'}
        </button>
      </form>
    </div>
  );
};

export default AddToVault;
