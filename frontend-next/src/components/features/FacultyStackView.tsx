'use client';
// ================================================================
// FacultyStackView — Faculty "My Groups" tab
// Shows up to 3 capacity slot cards for the faculty's evaluation groups.
// Always renders exactly 3 slots; empty ones shown as dashed cards.
// ================================================================
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';

interface GroupMember {
  email: string;
  full_name: string;
  is_registered: boolean;
}

interface GroupProject {
  id: number;
  title: string;
  members: GroupMember[];
}

interface EvaluationGroup {
  id: number;
  name: string;
  code: string;
  grad_year: number;
  project_count: number;
  projects: GroupProject[];
}

interface StackResponse {
  slots_total: number;
  slots_used: number;
  groups: EvaluationGroup[];
}

const TOTAL_SLOTS = 3;

function yearLabel(year: number): string {
  if (year === 1) return '1st Year';
  if (year === 2) return '2nd Year';
  if (year === 3) return '3rd Year';
  return `${year}th Year`;
}

function GroupCard({ group }: { group: EvaluationGroup }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="glass rounded-xl p-5 space-y-3 border border-slate-700/50">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-white text-sm truncate">{group.name}</h3>
            <span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full whitespace-nowrap">
              [{yearLabel(group.grad_year)}]
            </span>
          </div>
          <code className="text-xs bg-slate-700/70 text-cyan-300 font-mono px-2 py-0.5 rounded">
            {group.code}
          </code>
        </div>
        <span className="text-xs text-gray-400 flex-shrink-0">
          {group.project_count} project{group.project_count !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Expandable projects */}
      {group.projects.length > 0 && (
        <div>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition"
          >
            {expanded ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
            {expanded ? 'Hide projects' : 'Show projects'}
          </button>

          {expanded && (
            <div className="mt-3 space-y-3">
              {group.projects.map((proj) => (
                <div key={proj.id} className="bg-slate-800/50 rounded-lg p-3 space-y-2">
                  <p className="text-sm font-medium text-white">{proj.title}</p>
                  {proj.members.length > 0 ? (
                    <ul className="space-y-1">
                      {proj.members.map((m) => (
                        <li key={m.email} className="flex items-center gap-1.5 text-xs text-gray-300">
                          <Users size={11} className="text-gray-500 flex-shrink-0" aria-hidden="true" />
                          <span>{m.full_name || m.email}</span>
                          {m.is_registered && <VerifiedBadge type="blue" size={12} />}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-gray-500">No members yet</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function EmptySlotCard({ slotIndex }: { slotIndex: number }) {
  return (
    <div className="rounded-xl p-5 border-2 border-dashed border-slate-600/60 flex flex-col items-center justify-center gap-3 min-h-[140px] text-center">
      <p className="text-sm text-gray-500">Available slot {slotIndex + 1}</p>
      <a
        href="/dashboard?tab=evaluations"
        className="text-xs bg-slate-700 hover:bg-slate-600 text-gray-300 hover:text-white px-3 py-1.5 rounded-lg transition"
      >
        Create Group
      </a>
    </div>
  );
}

export function FacultyStackView() {
  const { data, isLoading, isError } = useQuery<StackResponse>({
    queryKey: ['faculty-stack'],
    queryFn: () => api.get('/api/evaluations/groups/stack'),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white">My Groups</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[...Array(TOTAL_SLOTS)].map((_, i) => (
            <div key={i} className="h-40 bg-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="glass rounded-xl p-6 text-center space-y-2">
        <p className="text-red-400 text-sm">Failed to load groups. Please try again.</p>
      </div>
    );
  }

  const groups = data?.groups ?? [];

  // Build exactly TOTAL_SLOTS entries: filled + empty padding
  const slots = Array.from({ length: TOTAL_SLOTS }, (_, i) => groups[i] ?? null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">My Groups</h2>
        <span className="text-xs text-gray-400">
          {data?.slots_used ?? groups.length}/{TOTAL_SLOTS} slots used
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {slots.map((group, i) =>
          group ? (
            <GroupCard key={group.id} group={group} />
          ) : (
            <EmptySlotCard key={`empty-${i}`} slotIndex={i} />
          )
        )}
      </div>
    </div>
  );
}
