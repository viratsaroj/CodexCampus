import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { User, Mail, Phone, GraduationCap, Building2, GitBranch, Calendar, FolderOpen, Bookmark, ChevronRight, ExternalLink } from 'lucide-react';
import { api } from '../utils/api';

const Dashboard = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') || 'profile';
  const [activeTab, setActiveTab] = useState(tabParam);

  const [handovers, setHandovers] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loadingHandovers, setLoadingHandovers] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);

  const user = (() => {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  })();

  useEffect(() => {
    setActiveTab(searchParams.get('tab') || 'profile');
  }, [searchParams]);

  useEffect(() => {
    if (activeTab === 'handovers' && handovers.length === 0) {
      setLoadingHandovers(true);
      api.get('/api/projects/me')
        .then((d) => setHandovers(d.projects || []))
        .catch(() => {})
        .finally(() => setLoadingHandovers(false));
    }
    if (activeTab === 'saved' && saved.length === 0) {
      setLoadingSaved(true);
      api.get('/api/users/saved')
        .then((d) => setSaved(d.projects || []))
        .catch(() => {})
        .finally(() => setLoadingSaved(false));
    }
  }, [activeTab]);

  const handleTab = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'profile' ? {} : { tab });
  };

  const initials = user?.fullName
    ? user.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const tabs = [
    { id: 'profile', label: 'Profile Overview', icon: User, color: 'text-cyan-400' },
    { id: 'handovers', label: 'Handed Over Projects', icon: FolderOpen, color: 'text-blue-400' },
    { id: 'saved', label: 'Saved Projects', icon: Bookmark, color: 'text-purple-400' },
  ];

  return (
    <div className="space-y-8 max-w-5xl mx-auto">

      {/* Faculty Banner */}
      {user?.role === 'faculty' && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-900 to-indigo-900 p-8 border border-blue-700/50">
          <div className="relative z-10">
            <p className="text-blue-300 text-sm font-semibold uppercase tracking-widest mb-1">Faculty Admin</p>
            <h2 className="text-3xl font-extrabold text-white">{user?.collegeName || 'Your Institution'}</h2>
            {user?.branch && <p className="text-blue-200 mt-1 text-lg">{user.branch} Department</p>}
          </div>
          <div className="absolute -right-20 -top-20 opacity-10 pointer-events-none">
            <svg width="400" height="400" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
              <path fill="#ffffff" d="M44.7,-76.4C58.8,-69.2,71.8,-59.1,81.4,-46.3C91,-33.5,97.2,-18,97,-2.6C96.8,12.8,90.2,28.1,80.7,41.2C71.2,54.3,58.8,65.2,44.5,73.1C30.2,81,15.1,85.9,-0.3,86.4C-15.7,86.9,-31.4,83.1,-45.3,75.1C-59.2,67.1,-71.3,54.9,-79.8,40.6C-88.3,26.3,-93.2,9.9,-91.3,-5.7C-89.4,-21.3,-80.7,-36,-70.5,-47.9C-60.3,-59.8,-48.6,-68.9,-35.3,-75.6C-22,-82.3,-7.1,-86.6,7,-98.6C21.1,-110.6,30.6,-83.6,44.7,-76.4Z" transform="translate(100 100)" />
            </svg>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar */}
        <div className="w-full md:w-64 flex-shrink-0">
          <div className="glass p-6 rounded-2xl flex flex-col items-center text-center">
            <div className="w-20 h-20 bg-gradient-to-tr from-cyan-400 to-blue-500 rounded-full flex items-center justify-center text-2xl font-bold text-white mb-3 shadow-lg shadow-cyan-500/20">
              {initials}
            </div>
            <h2 className="text-lg font-bold leading-tight">{user?.fullName || 'Unknown User'}</h2>
            <p className="text-cyan-400 text-xs mt-1 capitalize">{user?.role === 'faculty' ? 'Faculty Admin' : 'Student'}</p>
            {user?.collegeName && <p className="text-gray-400 text-xs mt-1">{user.collegeName}</p>}
          </div>

          <div className="mt-4 glass rounded-2xl overflow-hidden">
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
        </div>

        {/* Main content */}
        <div className="flex-1 min-w-0">

          {/* ── Profile Overview ── */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold">Profile Overview</h3>

              <div className="glass rounded-2xl p-6 space-y-4">
                <InfoRow icon={User} label="Full Name" value={user?.fullName} />
                <InfoRow icon={Mail} label="College Email" value={user?.email} />
                <InfoRow icon={Phone} label="Mobile Number" value={user?.mobile} />
                {user?.role === 'student' && (
                  <>
                    <InfoRow icon={Building2} label="College Name" value={user?.collegeName} />
                    <InfoRow icon={GraduationCap} label="Course" value={user?.course} />
                    <InfoRow icon={GitBranch} label="Branch" value={user?.branch} />
                    <InfoRow icon={Calendar} label="Graduation Year" value={user?.gradYear} />
                  </>
                )}
                {user?.role === 'faculty' && (
                  <>
                    <InfoRow icon={Building2} label="Institution" value={user?.collegeName} />
                    <InfoRow icon={GitBranch} label="Department" value={user?.branch} />
                  </>
                )}
              </div>

              <div className="glass rounded-2xl p-5 border border-yellow-500/20 bg-yellow-500/5">
                <p className="text-sm text-yellow-300 font-medium mb-1">Want to update your contact details?</p>
                <p className="text-xs text-gray-400">Email and mobile number changes require OTP verification. Other profile details cannot be edited after registration.</p>
              </div>
            </div>
          )}

          {/* ── Handed Over Projects ── */}
          {activeTab === 'handovers' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold">Handed Over Projects</h3>
              {loadingHandovers && <ProjectSkeleton />}
              {!loadingHandovers && handovers.length === 0 && (
                <div className="glass rounded-2xl p-8 text-center">
                  <FolderOpen size={40} className="text-blue-400 mx-auto mb-3 opacity-50" />
                  <p className="text-gray-400 text-sm">No handed over projects yet.</p>
                  <p className="text-gray-500 text-xs mt-1">Projects you add to the vault will appear here.</p>
                </div>
              )}
              {!loadingHandovers && handovers.length > 0 && (
                <div className="space-y-4">
                  {handovers.map((p) => <ProjectCard key={p.id} project={p} />)}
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
                <div className="glass rounded-2xl p-8 text-center">
                  <Bookmark size={40} className="text-purple-400 mx-auto mb-3 opacity-50" />
                  <p className="text-gray-400 text-sm">No saved projects yet.</p>
                  <p className="text-gray-500 text-xs mt-1">Bookmark projects from the Explore Vault and they will show up here.</p>
                </div>
              )}
              {!loadingSaved && saved.length > 0 && (
                <div className="space-y-4">
                  {saved.map((p) => <ProjectCard key={p.id} project={p} />)}
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

const ProjectCard = ({ project: p }) => (
  <div className="glass rounded-xl p-5">
    <div className="flex justify-between items-start">
      <h4 className="font-semibold text-base leading-tight">{p.title}</h4>
      {p.status && (
        <span className="text-xs px-2 py-1 rounded-full bg-slate-700 text-gray-300 ml-2 flex-shrink-0">{p.status}</span>
      )}
    </div>
    <p className="text-sm text-gray-400 mt-1 line-clamp-2">{p.description}</p>
    <div className="flex flex-wrap gap-2 mt-3">
      {p.tech_stacks && p.tech_stacks.filter(Boolean).slice(0, 4).map((t) => (
        <span key={t} className="bg-slate-700 px-2 py-1 rounded text-xs">{t}</span>
      ))}
    </div>
    {p.live_link && (
      <a href={p.live_link} target="_blank" rel="noopener noreferrer" className="mt-2 flex items-center space-x-1 text-xs text-cyan-400 hover:underline">
        <ExternalLink size={11} /><span>View</span>
      </a>
    )}
  </div>
);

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

const InfoRow = ({ icon: Icon, label, value }) => (
  <div className="flex items-start space-x-3 py-2 border-b border-slate-700/40 last:border-0">
    <div className="mt-0.5 flex-shrink-0">
      <Icon size={15} className="text-gray-400" />
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-xs text-gray-500 mb-0.5">{label}</p>
      <p className="text-sm font-medium text-white break-all">{value || <span className="text-gray-600 italic">Not provided</span>}</p>
    </div>
  </div>
);

export default Dashboard;
