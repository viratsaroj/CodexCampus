'use client';
// ================================================================
// ProjectDetailClient — interactive detail view for a single project
// Rendered by /project/[id]/page.tsx (server component passes project data)
// Faculty: adds "Claim to Group" section.
// ================================================================

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, ExternalLink, FileDown, Share2, Pencil, Trash2,
  Users, User, CheckCircle2, BookOpen, CheckCircle, Flag,
} from 'lucide-react';
import { api, BASE_URL, getValidToken } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import type { ProjectDetail, GroupMember } from '@/app/project/[id]/page';

// ── Status badge colours ──────────────────────────────────────────────────────
const statusStyles: Record<string, string> = {
  'Handover Ready':   'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'Need Maintainers': 'bg-yellow-500/20  text-yellow-300 border-yellow-500/30',
  'Active FYP':       'bg-blue-500/20    text-blue-300   border-blue-500/30',
  active:             'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  completed:          'bg-blue-500/20    text-blue-300   border-blue-500/30',
  archived:           'bg-slate-600/40   text-slate-400  border-slate-500/30',
};

const STATUS_LABELS: Record<string, string> = {
  'Need Maintainers': 'Need Improvement',
};
const statusLabel = (s: string) => STATUS_LABELS[s] ?? s;

// ── Tech pill colours (cycle through a palette) ───────────────────────────────
const TECH_COLOURS = [
  'bg-cyan-500/15 text-cyan-300',
  'bg-purple-500/15 text-purple-300',
  'bg-blue-500/15 text-blue-300',
  'bg-emerald-500/15 text-emerald-300',
  'bg-orange-500/15 text-orange-300',
  'bg-pink-500/15 text-pink-300',
];

function techColour(tech: string): string {
  let hash = 0;
  for (let i = 0; i < tech.length; i++) hash = (hash * 31 + tech.charCodeAt(i)) & 0xffff;
  return TECH_COLOURS[hash % TECH_COLOURS.length];
}

// ── Section wrapper ───────────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-slate-700/50 pt-5 space-y-2">
      <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">{title}</h2>
      {children}
    </div>
  );
}

// ── Types for evaluations ─────────────────────────────────────────────────────
interface EvaluationGroup { id: number; name: string; code: string; }
interface GroupsResponse  { groups: EvaluationGroup[]; }
interface ClaimResponse   { success: boolean; message: string; }

// ── ClaimToGroup (faculty only) ───────────────────────────────────────────────
function ClaimToGroup({ projectId }: { projectId: number }) {
  const qc = useQueryClient();
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [claimError, setClaimError]     = useState('');
  const [claimSuccess, setClaimSuccess] = useState('');

  const { data, isLoading } = useQuery<GroupsResponse>({
    queryKey: ['eval-groups-mine'],
    queryFn: () => api.get('/api/evaluations/groups/mine'),
  });

  const claimMutation = useMutation({
    mutationFn: (groupId: number) =>
      api.post<ClaimResponse>(`/api/projects/${projectId}/claim`, { group_id: groupId }),
    onSuccess: (res) => {
      setClaimSuccess(res.message ?? 'Project claimed successfully.');
      setClaimError('');
      qc.invalidateQueries({ queryKey: ['eval-groups-mine'] });
      qc.invalidateQueries({ queryKey: ['group-projects', Number(selectedGroupId)] });
    },
    onError: (err: unknown) => {
      setClaimError(err instanceof Error ? err.message : 'Failed to claim project.');
    },
  });

  const groups = data?.groups ?? [];

  if (isLoading) return <div className="h-10 bg-slate-800 rounded animate-pulse" />;

  if (claimSuccess) {
    return (
      <div className="flex items-center gap-2 text-emerald-400 text-sm py-1">
        <CheckCircle size={16} aria-hidden="true" />
        {claimSuccess}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {groups.length === 0 ? (
        <p className="text-xs text-gray-500">
          No active evaluation groups.{' '}
          <Link href="/dashboard?tab=evaluations" className="text-cyan-400 hover:underline">
            Create one
          </Link>{' '}
          first.
        </p>
      ) : (
        <div className="flex gap-2 flex-wrap items-center">
          <select
            value={selectedGroupId}
            onChange={(e) => setSelectedGroupId(e.target.value)}
            className="bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
          >
            <option value="">— Select group —</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name} ({g.code})</option>
            ))}
          </select>
          <button
            type="button"
            disabled={!selectedGroupId || claimMutation.isPending}
            onClick={() => {
              if (!selectedGroupId) return;
              setClaimError('');
              claimMutation.mutate(Number(selectedGroupId));
            }}
            className="bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
          >
            {claimMutation.isPending ? 'Claiming…' : 'Claim Project'}
          </button>
        </div>
      )}
      {claimError && <p className="text-xs text-red-400">{claimError}</p>}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
// ── Report categories ─────────────────────────────────────────────────────────
const REPORT_CATEGORIES: { value: string; label: string }[] = [
  { value: 'suspicious_file', label: 'Suspicious / Malicious file' },
  { value: 'spam',            label: 'Spam or fake project' },
  { value: 'inappropriate',   label: 'Inappropriate content' },
  { value: 'copyright',       label: 'Copyright violation' },
  { value: 'other',           label: 'Other' },
];

export function ProjectDetailClient({ project: p }: { project: ProjectDetail }) {
  const router = useRouter();
  const { user } = useAuthStore();
  const [copied, setCopied]               = useState(false);
  const [deleting, setDeleting]           = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError]     = useState('');
  const [reportOpen, setReportOpen]       = useState(false);
  const [reportCat, setReportCat]         = useState('');
  const [reportDesc, setReportDesc]       = useState('');
  const [reportMsg, setReportMsg]         = useState('');

  const isFaculty  = user?.role === 'faculty';
  const canEdit    = user && (user.id === p.lead_author_id || user.role === 'superadmin');
  const canReport  = user && !canEdit; // logged-in users who don't own the project

  // Marks are only visible to faculty/dept-admin from the SAME college AND same department,
  // or to superadmins. Students and viewers from other colleges/departments cannot see marks.
  const sameCollege = user?.college_name && p.college_name &&
    user.college_name.trim().toLowerCase() === p.college_name.trim().toLowerCase();
  const sameDept =
    // Faculty: check their departments[] array against the project's branch
    (user?.departments && p.author_branch &&
      user.departments.some(d => d.trim().toLowerCase() === p.author_branch!.trim().toLowerCase())) ||
    // Fallback: single branch field (student-role users shouldn't reach here but guard anyway)
    (user?.branch && p.author_branch &&
      user.branch.trim().toLowerCase() === p.author_branch.trim().toLowerCase());
  const canSeeMarks =
    user?.role === 'superadmin' ||
    ((user?.role === 'faculty') && sameCollege && sameDept);

  const formattedDate = p.created_at
    ? new Date(p.created_at).toLocaleDateString('en-IN', {
        year: 'numeric', month: 'long', day: 'numeric',
      })
    : null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked — silent */ }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await api.delete(`/api/projects/${p.id}`);
      router.push('/explore');
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Delete failed');
      setDeleting(false);
    }
  };

  const handleReport = async () => {
    if (!reportCat) return;
    try {
      const res = await api.post<{ message: string; error?: string }>(
        `/api/projects/${p.id}/report`,
        { category: reportCat, description: reportDesc || undefined },
      );
      setReportMsg(res.message ?? 'Report submitted.');
      setReportCat('');
      setReportDesc('');
    } catch (err: unknown) {
      setReportMsg(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-2 py-2">

      {/* Breadcrumb — Fitt's Law: larger tap target */}
      <nav aria-label="Breadcrumb" className="mb-4">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-cyan-400 transition py-2 pr-3 -ml-1 rounded-lg hover:bg-slate-800/50"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Explore
        </Link>
      </nav>

      {/* Main card */}
      <article className="glass rounded-2xl p-6 space-y-5">

        {/* ── Header ── */}
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {p.status && (
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${statusStyles[p.status] ?? 'bg-slate-700 text-gray-300 border-slate-600'}`}>
                {statusLabel(p.status)}
              </span>
            )}
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${p.is_group_project ? 'bg-purple-500/15 text-purple-300 border-purple-500/30' : 'bg-slate-700/40 text-slate-400 border-slate-600/40'}`}>
              {p.is_group_project ? (
                <span className="inline-flex items-center gap-1"><Users size={11} aria-hidden="true" /> Group</span>
              ) : (
                <span className="inline-flex items-center gap-1"><User size={11} aria-hidden="true" /> Solo</span>
              )}
            </span>
            {formattedDate && (
              <time dateTime={p.created_at} className="text-xs text-gray-500 ml-auto">
                {formattedDate}
              </time>
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-white leading-tight">{p.title}</h1>
        </header>

        {/* ── Lead author ── */}
        {p.author_name && (
          <Section title="Lead Author">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-white font-medium text-sm">{p.author_name}</span>
              {p.college_name    && <span className="text-xs text-gray-500">· {p.college_name}</span>}
              {p.author_branch   && <span className="text-xs text-gray-500">· {p.author_branch}</span>}
              {p.author_grad_year && <span className="text-xs text-gray-500">· {p.author_grad_year}</span>}
            </div>
          </Section>
        )}

        {/* ── Description ── */}
        {p.description && (
          <Section title="Description">
            <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{p.description}</p>
          </Section>
        )}

        {p.core_problem && (
          <Section title="Core Problem">
            <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{p.core_problem}</p>
          </Section>
        )}

        {p.what_works && (
          <Section title="What Works">
            <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{p.what_works}</p>
          </Section>
        )}

        {p.known_bugs && (
          <Section title="Known Bugs / Issues">
            <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{p.known_bugs}</p>
          </Section>
        )}

        {/* ── Tech stack ── */}
        {p.tech_stacks && p.tech_stacks.filter(Boolean).length > 0 && (
          <Section title="Tech Stack">
            <div className="flex flex-wrap gap-1.5" aria-label="Tech stacks">
              {p.tech_stacks.filter(Boolean).map((t) => (
                <span key={t} className={`text-xs px-2.5 py-1 rounded-full font-medium ${techColour(t)}`}>
                  {t}
                </span>
              ))}
            </div>
          </Section>
        )}

        {/* ── Team members ── */}
        {p.is_group_project && p.group_members && p.group_members.length > 0 && (
          <Section title="Team Members">
            <ul className="space-y-2">
              {p.group_members.map((m: GroupMember, i: number) => (
                <li key={m.email ?? i} className="flex items-center gap-2 text-sm">
                  {m.full_name ? (
                    <>
                      <span className="text-white">{m.full_name}</span>
                      {m.is_verified && m.verification_type && (
                        <VerifiedBadge type={m.verification_type} size={13} />
                      )}
                      <span className="text-gray-500 text-xs">{m.email}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-gray-500 italic">Unregistered member</span>
                      <span className="text-gray-600 text-xs">{m.email}</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* ── Marks ── */}
        {p.marks != null && canSeeMarks && (
          <Section title="Evaluation">
            <div className="glass rounded-xl p-4 space-y-1 border border-emerald-500/20">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-emerald-400" aria-hidden="true" />
                <span className="text-white font-semibold text-sm">
                  Score: {Number(p.marks).toFixed(1)}
                  {p.max_marks != null && ` / ${Number(p.max_marks).toFixed(0)}`}
                </span>
                {p.marks_faculty_name && (
                  <span className="text-xs text-gray-500 ml-auto">by {p.marks_faculty_name}</span>
                )}
              </div>
              {p.faculty_remarks && (
                <p className="text-gray-400 text-xs mt-2 leading-relaxed whitespace-pre-wrap pl-5">
                  {p.faculty_remarks}
                </p>
              )}
            </div>
          </Section>
        )}

        {/* ── Evaluation group badge ── */}
        {p.evaluation_group_id && (
          <Section title="Evaluation Group">
            <div className="inline-flex items-center gap-1.5 text-xs bg-blue-500/20 text-blue-300 px-3 py-1 rounded-full">
              <BookOpen size={11} aria-hidden="true" /> In evaluation group
            </div>
          </Section>
        )}

        {/* ── Faculty: Claim to Group ── */}
        {isFaculty && (
          <Section title="Claim to Evaluation Group">
            {p.evaluation_group_id ? (
              <p className="text-xs text-gray-500">
                This project is already assigned to an evaluation group.
              </p>
            ) : (
              <ClaimToGroup projectId={p.id} />
            )}
          </Section>
        )}

        {/* ── Action buttons — Fitt's Law: min 44px tap targets ── */}
        <div className="border-t border-slate-700/50 pt-5 flex flex-wrap gap-3">
          {p.live_link && (
            <a
              href={p.live_link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium transition min-h-[44px]"
            >
              <ExternalLink size={15} aria-hidden="true" /> View Live
            </a>
          )}

          {p.doc_url && (
            <DocButton projectId={p.id} />
          )}

          <button
            onClick={handleCopyLink}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium transition min-h-[44px]"
            aria-label="Copy link to clipboard"
          >
            <Share2 size={15} aria-hidden="true" />
            {copied ? 'Copied!' : 'Copy Link'}
          </button>
        </div>

        {/* ── Edit / Delete (lead author or superadmin) — Fitt's Law ── */}
        {canEdit && (
          <div className="border-t border-slate-700/50 pt-4 flex items-center gap-3 flex-wrap">
            <Link
              href={`/add-to-vault?edit=${p.id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-gray-300 hover:text-white text-sm font-medium transition min-h-[44px]"
            >
              <Pencil size={14} aria-hidden="true" /> Edit
            </Link>

            {confirmDelete ? (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm text-red-400">Are you sure?</span>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-sm font-medium transition min-h-[44px]"
                >
                  {deleting ? 'Deleting…' : 'Yes, Delete'}
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-gray-300 text-sm font-medium transition min-h-[44px]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-900/40 hover:bg-red-700/50 text-red-400 hover:text-red-300 text-sm font-medium transition min-h-[44px]"
              >
                <Trash2 size={14} aria-hidden="true" /> Delete
              </button>
            )}
            {deleteError && <span className="text-sm text-red-400">{deleteError}</span>}
          </div>
        )}

        {/* ── Report this project (logged-in non-owner) ── */}
        {canReport && (
          <div className="border-t border-slate-700/50 pt-4">
            {!reportOpen ? (
              <button
                type="button"
                onClick={() => { setReportOpen(true); setReportMsg(''); }}
                className="inline-flex items-center gap-1.5 text-xs text-gray-600 hover:text-red-400 transition py-1"
              >
                <Flag size={12} aria-hidden="true" /> Report this project
              </button>
            ) : (
              <div className="space-y-3 bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Flag size={12} className="text-red-400" aria-hidden="true" /> Report Project
                  </span>
                  <button
                    type="button"
                    onClick={() => { setReportOpen(false); setReportMsg(''); setReportCat(''); setReportDesc(''); }}
                    className="text-gray-600 hover:text-gray-400 text-xs transition"
                    aria-label="Close report form"
                  >✕</button>
                </div>

                {reportMsg ? (
                  <p className={`text-xs px-3 py-2 rounded-lg ${reportMsg.includes('submitted') ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                    {reportMsg}
                  </p>
                ) : (
                  <>
                    <select
                      value={reportCat}
                      onChange={(e) => setReportCat(e.target.value)}
                      className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:outline-none focus:ring-2 focus:ring-red-500/50 transition"
                    >
                      <option value="">— Select reason —</option>
                      {REPORT_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                    <textarea
                      rows={2}
                      value={reportDesc}
                      onChange={(e) => setReportDesc(e.target.value)}
                      placeholder="Additional details (optional)"
                      className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-red-500/50 transition resize-none"
                    />
                    <button
                      type="button"
                      disabled={!reportCat}
                      onClick={handleReport}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white text-xs font-medium transition"
                    >
                      <Flag size={12} aria-hidden="true" /> Submit Report
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

      </article>
    </div>
  );
}

// ── DocButton — separated to avoid inline async in event handler ──────────────
function DocButton({ projectId }: { projectId: number }) {
  const handleClick = async () => {
    // Session travels via HttpOnly cookie — no token header needed for new sessions.
    // getValidToken() handles legacy localStorage sessions transparently.
    const tok = getValidToken();
    const res = await fetch(`${BASE_URL}/api/projects/${projectId}/doc`, {
      headers: tok ? { Authorization: `Bearer ${tok}` } : {},
      credentials: 'include',
    });
    const { url } = await res.json() as { url: string };
    if (url) window.open(url, '_blank');
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition min-h-[44px]"
    >
      <FileDown size={15} aria-hidden="true" /> Download Document
    </button>
  );
}
