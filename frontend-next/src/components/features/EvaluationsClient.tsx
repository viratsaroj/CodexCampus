'use client';
// ================================================================
// EvaluationsClient — Main faculty evaluations component
// Sub-tabs: "Active Groups" and "Archived"
// Endpoints used:
//   POST   /api/evaluations/groups        — create group
//   GET    /api/evaluations/groups/mine   — list active groups
//   GET    /api/evaluations/groups/archived — list archived groups
//   DELETE /api/evaluations/groups/:id    — archive group
// ================================================================
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Plus, Trash2, Archive } from 'lucide-react';
import { api } from '@/lib/api';
import { MarkEntry } from '@/components/features/MarkEntry';

// ── Types ─────────────────────────────────────────────────────────────────────

interface ProjectMark {
  project_id: number;
  title: string;
  marks: number;
  max_marks: number;
  remarks?: string;
  updated_at: string;
  author_name: string;
}

interface ActiveGroup {
  id: number;
  name: string;
  code: string;
  branch: string;
  grad_year: number;
  created_at: string;
  project_count: number;
  marked_count: number;
}

interface GroupProject {
  id: number;
  title: string;
  evaluation_group_id: number | null;
}

interface ArchivedGroup {
  id: number;
  name: string;
  code: string;
  branch: string;
  grad_year: number;
  created_at: string;
  deleted_at: string;
  marked_count: number;
  marks: ProjectMark[];
}

interface ActiveGroupsResponse { groups: ActiveGroup[]; }
interface ArchivedGroupsResponse { groups: ArchivedGroup[]; }
interface GroupProjectsResponse { projects: GroupProject[]; }
interface CreateGroupResponse { group: ActiveGroup; }

// ── Helpers ───────────────────────────────────────────────────────────────────

function yearLabel(year: number): string {
  if (year === 1) return '1st Year';
  if (year === 2) return '2nd Year';
  if (year === 3) return '3rd Year';
  return `${year}th Year`;
}

// ── GroupProjectsList — fetches projects in a group on expand ─────────────────

function GroupProjectsList({ groupId }: { groupId: number }) {
  const { data, isLoading } = useQuery<GroupProjectsResponse>({
    queryKey: ['group-projects', groupId],
    queryFn: () => api.get(`/api/projects?evaluation_group_id=${groupId}`),
    staleTime: 30_000,
  });

  const [openMarkForm, setOpenMarkForm] = useState<number | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-2 mt-3">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="h-10 bg-slate-800/50 rounded animate-pulse" />
        ))}
      </div>
    );
  }

  const projects = data?.projects ?? [];

  if (!projects.length) {
    return (
      <p className="text-xs text-gray-500 mt-3">
        No projects claimed yet. Use the &quot;Claim Project&quot; button on any project page.
      </p>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      {projects.map((p) => (
        <div key={p.id} className="bg-slate-800/50 rounded-lg p-3 space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-sm text-white font-medium truncate">{p.title}</p>
            <button
              type="button"
              onClick={() => setOpenMarkForm(openMarkForm === p.id ? null : p.id)}
              className="text-xs bg-cyan-700 hover:bg-cyan-600 text-white px-3 py-1 rounded-lg transition flex-shrink-0"
            >
              {openMarkForm === p.id ? 'Cancel' : 'Assign Marks'}
            </button>
          </div>
          {openMarkForm === p.id && (
            <MarkEntry
              projectId={p.id}
              projectTitle={p.title}
              onSave={() => setOpenMarkForm(null)}
            />
          )}
        </div>
      ))}
    </div>
  );
}

// ── ActiveGroupCard ───────────────────────────────────────────────────────────

function ActiveGroupCard({
  group,
  onDelete,
}: {
  group: ActiveGroup;
  onDelete: (id: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="glass rounded-xl p-5 space-y-3 border border-slate-700/50">
      {/* Header row */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-white text-sm truncate">{group.name}</h3>
            <span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full whitespace-nowrap">
              {yearLabel(group.grad_year)}
            </span>
          </div>
          <code className="text-xs bg-slate-700/70 text-cyan-300 font-mono px-2 py-0.5 rounded">
            {group.code}
          </code>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-gray-400">
            {group.project_count} project{group.project_count !== 1 ? 's' : ''} ·{' '}
            {group.marked_count} marked
          </span>
          {confirming ? (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-red-400">Archive?</span>
              <button
                type="button"
                onClick={() => { onDelete(group.id); setConfirming(false); }}
                className="text-xs bg-red-700 hover:bg-red-600 text-white px-2 py-0.5 rounded transition"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="text-xs text-gray-400 hover:text-white px-2 py-0.5 rounded transition"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-400 transition"
              title="Archive group"
            >
              <Trash2 size={13} aria-hidden="true" /> Archive
            </button>
          )}
        </div>
      </div>

      {/* Expand / collapse projects */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition"
      >
        {expanded ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
        {expanded ? 'Hide projects' : 'Show projects'}
      </button>

      {expanded && <GroupProjectsList groupId={group.id} />}
    </div>
  );
}

// ── ArchivedGroupCard ─────────────────────────────────────────────────────────

function ArchivedGroupCard({ group }: { group: ArchivedGroup }) {
  const [expanded, setExpanded] = useState(false);

  const exportUrl = `/api/evaluations/groups/${group.id}/export`;

  return (
    <div className="glass rounded-xl p-5 space-y-3 border border-slate-700/40 opacity-80">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-gray-300 text-sm truncate">{group.name}</h3>
            <span className="text-xs bg-slate-600/60 text-gray-400 px-2 py-0.5 rounded-full whitespace-nowrap">
              {yearLabel(group.grad_year)}
            </span>
            <span className="text-xs bg-orange-500/20 text-orange-300 px-2 py-0.5 rounded-full whitespace-nowrap flex items-center gap-1">
              <Archive size={10} aria-hidden="true" /> Archived
            </span>
          </div>
          <code className="text-xs bg-slate-700/70 text-gray-400 font-mono px-2 py-0.5 rounded">
            {group.code}
          </code>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-gray-500">{group.marked_count} marks</span>
          <a
            href={exportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs bg-emerald-700/70 hover:bg-emerald-600 text-white px-3 py-1 rounded-lg transition"
          >
            Export Marks
          </a>
        </div>
      </div>

      {group.marks.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition"
          >
            {expanded ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
            {expanded ? 'Hide marks history' : 'Show marks history'}
          </button>

          {expanded && (
            <div className="mt-2 space-y-2">
              {group.marks.map((m) => (
                <div key={m.project_id} className="bg-slate-800/50 rounded-lg p-3 text-xs space-y-0.5">
                  <p className="text-white font-medium truncate">{m.title}</p>
                  <p className="text-gray-400">
                    {m.marks}/{m.max_marks} pts
                    {m.remarks && <span className="ml-2 text-gray-500">— {m.remarks}</span>}
                  </p>
                  {m.author_name && <p className="text-gray-500">by {m.author_name}</p>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Main EvaluationsClient ────────────────────────────────────────────────────

export function EvaluationsClient() {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState<'active' | 'archived'>('active');

  // Create-group form state
  const [groupName, setGroupName] = useState('');
  const [gradYear, setGradYear] = useState<2 | 3 | 4>(3);
  const [createError, setCreateError] = useState('');
  const [newGroupCode, setNewGroupCode] = useState('');

  const { data: activeData, isLoading: activeLoading } = useQuery<ActiveGroupsResponse>({
    queryKey: ['eval-groups-mine'],
    queryFn: () => api.get('/api/evaluations/groups/mine'),
    enabled: subTab === 'active',
  });

  const { data: archivedData, isLoading: archivedLoading } = useQuery<ArchivedGroupsResponse>({
    queryKey: ['eval-groups-archived'],
    queryFn: () => api.get('/api/evaluations/groups/archived'),
    enabled: subTab === 'archived',
  });

  const createMutation = useMutation({
    mutationFn: (body: { name: string; grad_year: number }) =>
      api.post<CreateGroupResponse>('/api/evaluations/groups', body),
    onSuccess: (res) => {
      setNewGroupCode(res.group.code);
      setGroupName('');
      setCreateError('');
      qc.invalidateQueries({ queryKey: ['eval-groups-mine'] });
      qc.invalidateQueries({ queryKey: ['faculty-stack'] });
    },
    onError: (err: unknown) => {
      setCreateError(err instanceof Error ? err.message : 'Failed to create group.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/evaluations/groups/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['eval-groups-mine'] });
      qc.invalidateQueries({ queryKey: ['eval-groups-archived'] });
      qc.invalidateQueries({ queryKey: ['faculty-stack'] });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setNewGroupCode('');
    if (!groupName.trim()) {
      setCreateError('Group name is required.');
      return;
    }
    createMutation.mutate({ name: groupName.trim(), grad_year: gradYear });
  };

  const activeGroups = activeData?.groups ?? [];
  const archivedGroups = archivedData?.groups ?? [];

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-white">Evaluations</h2>

      {/* Sub-tab switcher */}
      <div className="flex gap-1 glass rounded-xl p-1 max-w-xs" role="tablist">
        {(['active', 'archived'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={subTab === t}
            onClick={() => setSubTab(t)}
            className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition ${
              subTab === t ? 'bg-slate-700 text-white' : 'text-gray-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {t === 'active' ? 'Active Groups' : 'Archived'}
          </button>
        ))}
      </div>

      {/* ── Active Groups ── */}
      {subTab === 'active' && (
        <div className="space-y-5">
          {/* Create group form */}
          <div className="glass rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
              <Plus size={14} aria-hidden="true" /> New Evaluation Group
            </h3>

            <form onSubmit={handleCreate} className="space-y-3">
              <div className="flex gap-3 flex-wrap">
                <div className="flex-1 min-w-[180px]">
                  <label className="block text-xs text-gray-500 mb-1">Group Name</label>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g. FYP Batch 2025"
                    className="w-full bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Year</label>
                  <select
                    value={gradYear}
                    onChange={(e) => setGradYear(Number(e.target.value) as 2 | 3 | 4)}
                    className="bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                  >
                    <option value={2}>2nd Year</option>
                    <option value={3}>3rd Year</option>
                    <option value={4}>4th Year</option>
                  </select>
                </div>
              </div>

              {createError && <p className="text-xs text-red-400">{createError}</p>}

              <button
                type="submit"
                disabled={createMutation.isPending}
                className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
              >
                <Plus size={14} aria-hidden="true" />
                {createMutation.isPending ? 'Creating…' : 'Create Group'}
              </button>
            </form>

            {/* Show newly created code */}
            {newGroupCode && (
              <div className="bg-emerald-900/30 border border-emerald-700/50 rounded-xl p-4 space-y-1">
                <p className="text-xs text-emerald-400 font-medium">Group created! Share this code with students:</p>
                <code className="text-xl font-mono font-bold text-white tracking-widest">{newGroupCode}</code>
              </div>
            )}
          </div>

          {/* Active groups list */}
          {activeLoading ? (
            <div className="space-y-3">
              {[...Array(2)].map((_, i) => (
                <div key={i} className="h-28 bg-slate-800 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : !activeGroups.length ? (
            <div className="glass rounded-2xl p-8 text-center text-gray-500 text-sm">
              No active evaluation groups yet. Create one above.
            </div>
          ) : (
            <div className="space-y-3">
              {activeGroups.map((g) => (
                <ActiveGroupCard
                  key={g.id}
                  group={g}
                  onDelete={(id) => deleteMutation.mutate(id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Archived ── */}
      {subTab === 'archived' && (
        <div className="space-y-3">
          {archivedLoading ? (
            <div className="space-y-3">
              {[...Array(2)].map((_, i) => (
                <div key={i} className="h-24 bg-slate-800 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : !archivedGroups.length ? (
            <div className="glass rounded-2xl p-8 text-center text-gray-500 text-sm">
              No archived groups yet.
            </div>
          ) : (
            archivedGroups.map((g) => <ArchivedGroupCard key={g.id} group={g} />)
          )}
        </div>
      )}
    </div>
  );
}
