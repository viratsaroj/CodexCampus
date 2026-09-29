import { useState, useEffect, useCallback } from 'react';
import { Search, Bookmark, BookmarkCheck, ExternalLink } from 'lucide-react';
import { api } from '../utils/api';

const TECH_OPTIONS = ['React', 'Python', 'Node.js', 'MongoDB', 'PostgreSQL', 'Django', 'Flutter', 'Java', 'IoT', 'ML/AI'];
const STATUS_OPTIONS = ['Handover Ready', 'Need Maintainers', 'Active FYP'];

const ExploreVault = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedTech, setSelectedTech] = useState([]);
  const [selectedStatus, setSelectedStatus] = useState([]);
  const [savedIds, setSavedIds] = useState(new Set());

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (selectedStatus.length === 1) params.set('status', selectedStatus[0]);
      if (selectedTech.length === 1) params.set('tech', selectedTech[0]);
      const data = await api.get(`/api/projects?${params.toString()}`);
      if (data.error) throw new Error(data.error);

      // Multi-tech client-side filter (backend handles single, we handle multiple)
      let results = data.projects || [];
      if (selectedTech.length > 1) {
        results = results.filter((p) =>
          selectedTech.every((t) =>
            p.tech_stacks && p.tech_stacks.some((ts) => ts && ts.toLowerCase() === t.toLowerCase())
          )
        );
      }
      if (selectedStatus.length > 1) {
        results = results.filter((p) => selectedStatus.includes(p.status));
      }
      setProjects(results);
    } catch (err) {
      setError(err.message || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, [search, selectedTech, selectedStatus]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const toggleTech = (t) => setSelectedTech((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);
  const toggleStatus = (s) => setSelectedStatus((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);

  const toggleSave = async (projectId) => {
    const isSaved = savedIds.has(projectId);
    setSavedIds((prev) => {
      const next = new Set(prev);
      isSaved ? next.delete(projectId) : next.add(projectId);
      return next;
    });
    try {
      if (isSaved) {
        await api.delete(`/api/users/saved/${projectId}`);
      } else {
        await api.post(`/api/users/saved/${projectId}`, {});
      }
    } catch {
      // Revert on failure
      setSavedIds((prev) => {
        const next = new Set(prev);
        isSaved ? next.add(projectId) : next.delete(projectId);
        return next;
      });
    }
  };

  const statusColors = {
    'Handover Ready': 'bg-emerald-500/20 text-emerald-300',
    'Need Maintainers': 'bg-yellow-500/20 text-yellow-300',
    'Active FYP': 'bg-blue-500/20 text-blue-300',
    'Active': 'bg-blue-500/20 text-blue-300',
  };

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold">Explore Campus Projects</h1>
        <p className="text-gray-400 mt-2">Discover codebases, tech stacks and find projects ready to hand over</p>
      </div>

      {/* Search bar */}
      <div className="max-w-3xl mx-auto relative">
        <input
          type="text"
          placeholder="Search by title, description or keyword..."
          className="w-full bg-slate-800/50 border border-slate-700 rounded-full py-4 pl-12 pr-6 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar Filters */}
        <aside className="w-full md:w-64 glass p-6 rounded-xl h-fit flex-shrink-0">
          <h3 className="font-bold mb-4 border-b border-slate-700 pb-2 text-sm uppercase tracking-wider text-gray-300">Filter By</h3>

          <div className="mb-5">
            <h4 className="font-semibold text-cyan-400 mb-2 text-sm">Tech Stack</h4>
            <div className="space-y-2 text-sm text-gray-300">
              {TECH_OPTIONS.map((t) => (
                <label key={t} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedTech.includes(t)}
                    onChange={() => toggleTech(t)}
                    className="accent-cyan-400"
                  />
                  <span>{t}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <h4 className="font-semibold text-purple-400 mb-2 text-sm">Status</h4>
            <div className="space-y-2 text-sm text-gray-300">
              {STATUS_OPTIONS.map((s) => (
                <label key={s} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedStatus.includes(s)}
                    onChange={() => toggleStatus(s)}
                    className="accent-purple-400"
                  />
                  <span>{s}</span>
                </label>
              ))}
            </div>
          </div>

          {(selectedTech.length > 0 || selectedStatus.length > 0) && (
            <button
              onClick={() => { setSelectedTech([]); setSelectedStatus([]); }}
              className="text-xs text-red-400 hover:underline mt-2"
            >
              Clear all filters
            </button>
          )}
        </aside>

        {/* Project Grid */}
        <div className="flex-1">
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
            <div className="glass rounded-xl p-12 text-center">
              <p className="text-gray-400">No projects found. Try adjusting your filters.</p>
            </div>
          )}

          {!loading && !error && projects.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {projects.map((p) => (
                <div key={p.id} className="glass p-6 rounded-xl hover:border-cyan-500/50 transition group relative flex flex-col">
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="text-lg font-bold group-hover:text-cyan-300 transition leading-tight pr-8">{p.title}</h3>
                    <button
                      onClick={() => toggleSave(p.id)}
                      className="absolute top-4 right-4 text-gray-500 hover:text-cyan-400 transition"
                      title={savedIds.has(p.id) ? 'Unsave' : 'Save project'}
                    >
                      {savedIds.has(p.id) ? <BookmarkCheck size={18} className="text-cyan-400" /> : <Bookmark size={18} />}
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mb-3">
                    by {p.author_name} {p.college_name ? `· ${p.college_name}` : ''}
                  </p>
                  <p className="text-gray-300 text-sm line-clamp-3 flex-1">{p.description}</p>
                  <div className="mt-4 flex flex-wrap gap-2 items-center">
                    {p.tech_stacks && p.tech_stacks.filter(Boolean).slice(0, 4).map((t) => (
                      <span key={t} className="bg-slate-700 px-2 py-1 rounded text-xs">{t}</span>
                    ))}
                    {p.status && (
                      <span className={`ml-auto text-xs px-2 py-1 rounded-full font-medium ${statusColors[p.status] || 'bg-slate-600/30 text-gray-300'}`}>
                        {p.status}
                      </span>
                    )}
                  </div>
                  {p.live_link && (
                    <a href={p.live_link} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center space-x-1 text-xs text-cyan-400 hover:underline">
                      <ExternalLink size={12} /><span>View Project</span>
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExploreVault;
