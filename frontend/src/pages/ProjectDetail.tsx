import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ExternalLink, User, Building2, GitBranch,
  Calendar, Bookmark, BookmarkCheck, Zap, Bug, CheckCircle2, Mail,
  type LucideIcon,
} from 'lucide-react';
import { api } from '../utils/api';
import BASE_URL from '../utils/api';

// Read role from localStorage — avoids an extra API call
const getUserRole = (): string => {
  try { return (JSON.parse(localStorage.getItem('user') ?? 'null') as { role?: string } | null)?.role ?? ''; }
  catch { return ''; }
};

const statusColors: Record<string, string> = {
  'Handover Ready':   'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'Need Maintainers': 'bg-yellow-500/20  text-yellow-300  border-yellow-500/30',
  'Active FYP':       'bg-blue-500/20    text-blue-300    border-blue-500/30',
  'Active':           'bg-blue-500/20    text-blue-300    border-blue-500/30',
};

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

const ProjectDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);

  useEffect(() => {
    const fetchProject = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await api.get<{ error?: string; project?: Project }>(`/api/projects/${id}`);
        if (data.error) throw new Error(data.error);
        if (data.project) setProject(data.project);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load project');
      } finally {
        setLoading(false);
      }
    };
    fetchProject();
  }, [id]);

  const toggleSave = async () => {
    setSaveLoading(true);
    try {
      if (saved) {
        await api.delete(`/api/users/saved/${id}`);
        setSaved(false);
      } else {
        await api.post(`/api/users/saved/${id}`, {});
        setSaved(true);
      }
    } catch {
      // revert on failure is implicit — saved state unchanged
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
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl md:text-3xl font-bold leading-tight">{p.title}</h1>
            <div className="flex flex-wrap gap-3 mt-3 text-sm text-gray-400">
              <span className="flex items-center gap-1.5">
                <User size={13} className="text-cyan-400" />
                {p.author_name}
              </span>
              {p.college_name && (
                <span className="flex items-center gap-1.5">
                  <Building2 size={13} className="text-blue-400" />
                  {p.college_name}
                </span>
              )}
              {p.author_branch && (
                <span className="flex items-center gap-1.5">
                  <GitBranch size={13} className="text-purple-400" />
                  {p.author_branch}
                </span>
              )}
              {p.author_grad_year && (
                <span className="flex items-center gap-1.5">
                  <Calendar size={13} className="text-emerald-400" />
                  Class of {p.author_grad_year}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            {p.status && (
              <span className={`text-xs px-3 py-1.5 rounded-full font-medium border ${statusColors[p.status] ?? 'bg-slate-600/30 text-gray-300 border-slate-600/30'}`}>
                {p.status}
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
              <ExternalLink size={14} /> View Project / Repo
            </a>
          )}
          {p.doc_url && (
            <button
              className="flex items-center gap-2 text-sm text-blue-400 hover:underline"
              onClick={async () => {
                const token = localStorage.getItem('token');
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

        {/* Contact student — visible only to faculty */}
        {p.author_email && getUserRole() === 'faculty' && (
          <div className="mt-5 flex items-center gap-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-4 py-3">
            <Mail size={15} className="text-indigo-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-gray-400 mb-0.5">Contact Student</p>
              <a
                href={`mailto:${p.author_email}`}
                className="text-sm text-indigo-300 hover:text-indigo-200 hover:underline break-all transition"
              >
                {p.author_email}
              </a>
            </div>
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
    </div>
  );
};

export default ProjectDetail;
