'use client';
// ================================================================
// DashboardClient — Next.js port of Dashboard
// Key changes from Vite version:
//   - useNavigate/Link (react-router) → useRouter/Link (next)
//   - localStorage → useAuthStore
//   - import paths updated
// ================================================================
import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  User, FolderOpen, Bookmark, LogOut, Pencil, ExternalLink,
  BookOpen, type LucideIcon, CheckCircle, X, Save, Users, GraduationCap, ClipboardList, Eye,
} from 'lucide-react';
import { api, BASE_URL, getValidToken } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { DEPARTMENTS } from '@/lib/departments';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { FacultyStackView } from '@/components/features/FacultyStackView';
import { StudentFacultyView } from '@/components/features/StudentFacultyView';
import { EvaluationsClient } from '@/components/features/EvaluationsClient';
import { RubricEditor } from '@/components/features/RubricEditor';
import type { UserRole } from '@/types';

interface UserProfile {
  id: number; full_name: string; email: string;
  mobile?: string; role: UserRole; college_name?: string;
  course?: string; branch?: string; grad_year?: number;
  is_verified?: boolean; verification_type?: 'blue' | 'gold' | null;
  qualifications?: string; specialisations?: string;
  faculty_bio?: string; office_hours?: string; linkedin_url?: string;
  departments?: string[];
  profile_photo?: string | null;
}

interface Project {
  id: number; title: string; description?: string;
  status?: string; live_link?: string; doc_url?: string;
  tech_stacks?: string[]; lead_author_id?: number;
}

const statusColors: Record<string, string> = {
  'Handover Ready': 'bg-emerald-500/20 text-emerald-300',
  'Need Maintainers': 'bg-yellow-500/20 text-yellow-300',
  'Active FYP': 'bg-blue-500/20 text-blue-300',
};

function ProjectCard({ project: p }: { project: Project }) {
  return (
    <div className="glass rounded-xl p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-white text-sm">{p.title}</h3>
        {p.status && <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${statusColors[p.status] ?? 'bg-slate-700 text-gray-300'}`}>{p.status}</span>}
      </div>
      {p.description && <p className="text-gray-400 text-xs line-clamp-2">{p.description}</p>}
      {p.tech_stacks && p.tech_stacks.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {p.tech_stacks.slice(0, 5).map((t) => <span key={t} className="text-xs bg-slate-700/60 text-gray-300 px-2 py-0.5 rounded-full">{t}</span>)}
        </div>
      )}
      <div className="flex items-center gap-3 pt-1">
        {p.live_link && (
          <a href={p.live_link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-cyan-400 hover:underline">
            <ExternalLink size={11} aria-hidden="true" /> Live Demo
          </a>
        )}
        {p.doc_url && (
          <button
            onClick={async () => {
                  // Session travels via HttpOnly cookie — no token header needed
                  const res = await fetch(`${BASE_URL}/api/projects/${p.id}/doc`, { credentials: 'include' });
                  const { url } = await res.json() as { url: string };
                  if (url) window.open(url, '_blank');
                }}
            className="flex items-center gap-1 text-xs text-blue-400 hover:underline"
          >
            📄 View Report
          </button>
        )}
        <Link
          href={`/project/${p.id}`}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition ml-auto"
          aria-label={`View details for ${p.title}`}
        >
          <Eye size={11} aria-hidden="true" /> View Details
        </Link>
      </div>
    </div>
  );
}

export function DashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { user, isAuthenticated, clearAuth } = useAuthStore();
  const tab = searchParams.get('tab') ?? 'profile';

  // Photo upload state
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoUploading, setPhotoUploading] = useState(false);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploading(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await fetch(`${BASE_URL}/api/users/me/photo`, {
        method: 'PUT',
        credentials: 'include',
        body: fd,
      });
      if (res.ok) {
        qc.invalidateQueries({ queryKey: ['profile'] });
      }
    } catch {
      /* non-fatal */
    } finally {
      setPhotoUploading(false);
      // Reset input so the same file can be re-selected if needed
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  // Delete account state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleDeleteAccount = async () => {
    if (!deletePassword) { setDeleteError('Please enter your password to confirm.'); return; }
    setDeleteLoading(true); setDeleteError('');
    try {
      const res = await fetch(`${BASE_URL}/api/users/me`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to delete account');
      clearAuth();
      qc.clear();
      router.push('/');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete account');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Faculty profile state
  const [facQuals, setFacQuals] = useState('');
  const [facSpecs, setFacSpecs] = useState('');
  const [facBio, setFacBio] = useState('');
  const [facHours, setFacHours] = useState('');
  const [facLinkedin, setFacLinkedin] = useState('');
  const [facDepts, setFacDepts] = useState<string[]>([]);
  const [facSaving, setFacSaving] = useState(false);
  const [facSaved, setFacSaved] = useState(false);

  useEffect(() => {
    if (!isAuthenticated && !getValidToken()) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
      router.push('/');
    }
  }, [isAuthenticated, router]);

  const { data: profileData, isLoading: profileLoading } = useQuery<{ user: UserProfile }>({
    queryKey: ['profile'],
    queryFn: () => api.get('/api/users/me'),
    enabled: isAuthenticated,
  });

  // Seed faculty fields when profile loads
  useEffect(() => {
    if (profileData?.user) {
      const p = profileData.user;
      setFacQuals(p.qualifications ?? '');
      setFacSpecs(p.specialisations ?? '');
      setFacBio(p.faculty_bio ?? '');
      setFacHours(p.office_hours ?? '');
      setFacLinkedin(p.linkedin_url ?? '');
      setFacDepts(p.departments ?? []);
    }
  }, [profileData]);

  const { data: projectsData, isLoading: projectsLoading } = useQuery<{ projects: Project[] }>({
    queryKey: ['my-projects'],
    queryFn: () => api.get('/api/projects/me'),
    enabled: isAuthenticated && tab === 'handovers',
  });

  const { data: savedData, isLoading: savedLoading } = useQuery<{ projects: Project[] }>({
    queryKey: ['saved'],
    queryFn: () => api.get('/api/users/saved'),
    enabled: isAuthenticated && tab === 'saved',
  });

  const removeSavedMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/api/users/saved/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['saved'] }),
  });

  const handleLogout = async () => {
    try { await api.post('/api/auth/logout', {}); } catch { /* non-fatal */ }
    clearAuth();
    qc.clear();
    router.push('/');
  };

  const profile = profileData?.user;
  const displayName = profile?.full_name ?? (user?.full_name ?? '');
  const initials = displayName
    ? displayName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const gradYear = user?.grad_year ?? profile?.grad_year ?? 0;
  const isFaculty = user?.role === 'faculty';
  const isUpperYearStudent = user?.role === 'student' && gradYear >= 3;

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User, color: 'text-cyan-400' },
    { id: 'handovers', label: 'My Projects', icon: FolderOpen, color: 'text-blue-400' },
    { id: 'saved', label: 'Saved', icon: Bookmark, color: 'text-purple-400' },
    ...(isFaculty ? [{ id: 'stack', label: 'My Groups', icon: Users, color: 'text-emerald-400' }] : []),
    ...(isFaculty ? [{ id: 'evaluations', label: 'Evaluations', icon: ClipboardList, color: 'text-amber-400' }] : []),
    ...(isUpperYearStudent ? [{ id: 'myfaculty', label: 'My Faculty', icon: GraduationCap, color: 'text-amber-400' }] : []),
  ];

  if (!isAuthenticated) return null;

  const handleSaveFacultyProfile = async () => {
    setFacSaving(true);
    try {
      await api.put('/api/users/me', {
        qualifications: facQuals,
        specialisations: facSpecs,
        faculty_bio: facBio,
        office_hours: facHours,
        linkedin_url: facLinkedin,
        departments: facDepts,
      });
      qc.invalidateQueries({ queryKey: ['profile'] });
      setFacSaved(true);
      setTimeout(() => setFacSaved(false), 2500);
    } catch {
      /* non-fatal */
    } finally {
      setFacSaving(false);
    }
  };

  const toggleFacDept = (val: string) =>
    setFacDepts((prev) => prev.includes(val) ? prev.filter((d) => d !== val) : [...prev, val]);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Avatar header */}
      <div className="glass rounded-2xl p-6 flex items-center gap-4">
        {/* Clickable avatar — shows photo if set, else initials */}
        <button
          type="button"
          onClick={() => photoInputRef.current?.click()}
          title="Upload profile photo"
          className="relative w-16 h-16 rounded-full flex-shrink-0 overflow-hidden focus:outline-none focus:ring-2 focus:ring-cyan-500 group"
          aria-label="Upload profile photo"
        >
          {profile?.profile_photo ? (
            <img
              src={profile.profile_photo}
              alt={displayName}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-tr from-cyan-400 to-blue-500 flex items-center justify-center text-xl font-bold text-white">
              {initials}
            </div>
          )}
          {/* Upload overlay on hover / while uploading */}
          <div className={`absolute inset-0 bg-black/50 flex items-center justify-center transition-opacity ${photoUploading ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
            {photoUploading
              ? <svg className="w-5 h-5 text-white animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>
              : <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
            }
          </div>
        </button>
        {/* Hidden file input */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePhotoChange}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h1 className="text-xl font-bold text-white truncate">{displayName || 'Loading...'}</h1>
            {profile?.is_verified && profile.verification_type && (
              <VerifiedBadge type={profile.verification_type} size={18} />
            )}
          </div>
          <p className="text-sm text-gray-400">{profile?.email}</p>
          {profile?.college_name && <p className="text-xs text-gray-500 mt-0.5">{profile.college_name}</p>}
          {!profile?.is_verified && profile?.verification_type === null && (() => {
            const domain = profile?.email?.split('@')[1]?.toLowerCase() ?? '';
            const personalDomains = ['gmail.com','yahoo.com','yahoo.in','hotmail.com','outlook.com','live.com','icloud.com','rediffmail.com','protonmail.com'];
            return personalDomains.includes(domain);
          })() && (
            <p className="text-xs text-gray-600 mt-1">Using personal email — no verification tick. Update to college email for verification.</p>
          )}
        </div>
        <button onClick={handleLogout} title="Logout" className="flex items-center gap-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 px-3 py-2 rounded-lg transition text-sm">
          <LogOut size={15} aria-hidden="true" /> <span className="hidden sm:inline">Logout</span>
        </button>
      </div>

      {/* Tabs */}
      <nav className="flex gap-1 glass rounded-xl p-1" aria-label="Dashboard tabs" role="tablist">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/dashboard?tab=${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition ${tab === t.id ? 'bg-slate-700 text-white' : 'text-gray-400 hover:text-white hover:bg-slate-800'}`}
          >
            <t.icon size={15} aria-hidden="true" className={tab === t.id ? t.color : ''} />
            {t.label}
          </Link>
        ))}
      </nav>

      {/* Profile Tab */}
      {tab === 'profile' && (
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">Profile Details</h2>
          {profileLoading ? (
            <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-10 bg-slate-800 rounded-lg animate-pulse" />)}</div>
          ) : profile ? (
            <dl className="space-y-3 text-sm">
              {[
                { label: 'Full Name', value: profile.full_name },
                { label: 'Email', value: profile.email },
                { label: 'Mobile', value: profile.mobile ?? 'Not set' },
                { label: 'Role', value: profile.role },
                { label: 'College', value: profile.college_name },
                { label: 'Course', value: profile.course },
                { label: 'Branch', value: profile.branch },
                { label: 'Grad Year', value: profile.grad_year?.toString() },
              ].filter((r) => r.value).map((r) => (
                <div key={r.label} className="flex items-center gap-3">
                  <dt className="text-gray-500 w-24 flex-shrink-0">{r.label}</dt>
                  <dd className="text-white">{r.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {/* Faculty Profile section */}
          {profile?.role === 'faculty' && (
            <div className="mt-6 pt-5 border-t border-slate-700/50 space-y-4">
              <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider">Faculty Profile</h3>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Qualifications <span className="text-gray-600">(comma-separated, e.g. M.Tech, PhD)</span></label>
                  <textarea
                    rows={2}
                    value={facQuals}
                    onChange={(e) => setFacQuals(e.target.value)}
                    placeholder="M.Tech, PhD, B.E."
                    className="w-full bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-500 mb-1">Specialisations <span className="text-gray-600">(comma-separated)</span></label>
                  <textarea
                    rows={2}
                    value={facSpecs}
                    onChange={(e) => setFacSpecs(e.target.value)}
                    placeholder="Machine Learning, Data Structures, Cloud Computing"
                    className="w-full bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-500 mb-1">Bio</label>
                  <textarea
                    rows={3}
                    value={facBio}
                    onChange={(e) => setFacBio(e.target.value)}
                    placeholder="A short introduction about yourself..."
                    className="w-full bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-500 mb-1">Office Hours</label>
                  <input
                    type="text"
                    value={facHours}
                    onChange={(e) => setFacHours(e.target.value)}
                    placeholder="Mon–Fri 10:00–12:00"
                    className="w-full bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-500 mb-1">LinkedIn URL</label>
                  <input
                    type="url"
                    value={facLinkedin}
                    onChange={(e) => setFacLinkedin(e.target.value)}
                    placeholder="https://linkedin.com/in/yourprofile"
                    className="w-full bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-500 mb-2">Departments</label>
                  <div className="flex flex-wrap gap-2">
                    {DEPARTMENTS.map((d) => (
                      <label key={d.value} className="flex items-center gap-1.5 text-sm text-gray-300 cursor-pointer hover:text-white transition">
                        <input
                          type="checkbox"
                          checked={facDepts.includes(d.value)}
                          onChange={() => toggleFacDept(d.value)}
                          className="accent-cyan-500"
                        />
                        {d.value}
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={handleSaveFacultyProfile}
                disabled={facSaving}
                className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
              >
                <Save size={14} aria-hidden="true" />
                {facSaving ? 'Saving…' : facSaved ? '✓ Saved' : 'Save Faculty Profile'}
              </button>
            </div>
          )}

          {/* ── Danger Zone — Delete Account (GDPR Art. 17) ─────────────────── */}
          <div className="mt-6 pt-5 border-t border-red-900/30 space-y-3">
            <h3 className="text-sm font-bold text-red-400 uppercase tracking-wider">Danger Zone</h3>
            {!showDeleteConfirm ? (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="text-sm text-red-400 border border-red-800 hover:bg-red-900/20 px-4 py-2 rounded-lg transition"
              >
                Delete My Account
              </button>
            ) : (
              <div className="space-y-3 bg-red-950/20 border border-red-900/40 rounded-xl p-4">
                <p className="text-sm text-red-300">This will <strong>permanently delete</strong> your account and all your data. This cannot be undone.</p>
                <input
                  type="password"
                  placeholder="Enter your password to confirm"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  aria-label="Password to confirm account deletion"
                  className="w-full bg-slate-800/60 border border-red-800 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-red-500 transition"
                />
                {deleteError && <p role="alert" className="text-red-400 text-xs">{deleteError}</p>}
                <div className="flex gap-2">
                  <button
                    onClick={handleDeleteAccount}
                    disabled={deleteLoading}
                    className="text-sm bg-red-700 hover:bg-red-600 disabled:opacity-60 text-white px-4 py-2 rounded-lg transition font-medium"
                  >
                    {deleteLoading ? 'Deleting…' : 'Yes, Delete My Account'}
                  </button>
                  <button
                    onClick={() => { setShowDeleteConfirm(false); setDeletePassword(''); setDeleteError(''); }}
                    className="text-sm text-gray-400 hover:text-white px-4 py-2 rounded-lg transition border border-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* My Projects Tab */}
      {tab === 'handovers' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-white">My Projects</h2>
          {projectsLoading ? (
            <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="h-32 bg-slate-800 rounded-xl animate-pulse" />)}</div>
          ) : !projectsData?.projects?.length ? (
            <div className="glass rounded-2xl p-10 text-center space-y-4">
              <BookOpen size={40} className="text-gray-600 mx-auto" aria-hidden="true" />
              <p className="text-gray-400">You haven&apos;t added any projects yet.</p>
              <Link href="/add-to-vault" className="inline-block bg-gradient-to-r from-cyan-500 to-blue-500 text-white px-6 py-3 rounded-lg font-semibold hover:opacity-90 transition">
                Add Your First Project
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {projectsData.projects.map((p) => <ProjectCard key={p.id} project={p} />)}
            </div>
          )}
        </div>
      )}

      {/* Faculty Stack Tab */}
      {tab === 'stack' && isFaculty && <FacultyStackView />}

      {/* Faculty Evaluations Tab */}
      {tab === 'evaluations' && isFaculty && (
        <div className="space-y-6">
          <EvaluationsClient />
          <RubricEditor />
        </div>
      )}

      {/* Student Faculty Tab */}
      {tab === 'myfaculty' && isUpperYearStudent && <StudentFacultyView />}

      {/* Saved Tab */}
      {tab === 'saved' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-white">Saved Projects</h2>
          {savedLoading ? (
            <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="h-32 bg-slate-800 rounded-xl animate-pulse" />)}</div>
          ) : !savedData?.projects?.length ? (
            <div className="glass rounded-2xl p-10 text-center space-y-4">
              <Bookmark size={40} className="text-gray-600 mx-auto" aria-hidden="true" />
              <p className="text-gray-400">No saved projects yet.</p>
              <Link href="/explore" className="inline-block bg-gradient-to-r from-cyan-500 to-blue-500 text-white px-6 py-3 rounded-lg font-semibold hover:opacity-90 transition">
                Explore Vault
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {savedData.projects.map((p) => (
                <div key={p.id} className="relative">
                  <ProjectCard project={p} />
                  <button
                    onClick={() => removeSavedMutation.mutate(p.id)}
                    className="absolute top-3 right-3 text-gray-500 hover:text-red-400 transition"
                    aria-label="Remove from saved"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
