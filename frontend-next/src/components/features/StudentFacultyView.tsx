'use client';
// ================================================================
// StudentFacultyView — 3rd/4th year students' "My Faculty" tab
// Shows faculty who have created evaluation groups targeting
// the student's grad_year. Students can note a group code to
// contact their faculty (full join wired in ST-9).
// ================================================================
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GraduationCap } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';

interface FacultyGroup {
  id: number;
  name: string;
  code: string;
  grad_year: number;
  faculty_name: string;
  faculty_verified: boolean;
  faculty_verification_type: 'blue' | 'gold' | null;
  project_count: number;
}

function SkeletonCard() {
  return (
    <div className="glass rounded-xl p-5 space-y-3 animate-pulse">
      <div className="h-4 bg-slate-700 rounded w-2/3" />
      <div className="h-3 bg-slate-700 rounded w-1/2" />
      <div className="h-8 bg-slate-700 rounded" />
    </div>
  );
}

function FacultyGroupCard({ group }: { group: FacultyGroup }) {
  const [codeInput, setCodeInput] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleJoin = () => {
    if (!codeInput.trim()) return;
    setInfoMessage(`Contact your faculty with code: ${codeInput.trim().toUpperCase()}`);
  };

  return (
    <div className="glass rounded-xl p-5 space-y-4 border border-slate-700/40">
      {/* Faculty name + badge */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-white text-sm">{group.faculty_name}</span>
            {group.faculty_verified && group.faculty_verification_type && (
              <VerifiedBadge
                type={group.faculty_verification_type === 'gold' ? 'gold' : 'blue'}
                size={14}
              />
            )}
          </div>
          <p className="text-xs text-gray-400">{group.name}</p>
        </div>
        <code className="text-xs bg-slate-700/70 text-cyan-300 font-mono px-2 py-0.5 rounded flex-shrink-0">
          {group.code}
        </code>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-4 text-xs text-gray-400">
        <span>{group.project_count} project{group.project_count !== 1 ? 's' : ''}</span>
      </div>

      {/* Join section */}
      <div className="space-y-2 pt-1 border-t border-slate-700/40">
        <p className="text-xs text-gray-500">Enter group code to join:</p>
        <div className="flex gap-2">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => { setCodeInput(e.target.value); setInfoMessage(''); }}
            placeholder={group.code}
            className="flex-1 bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-xs placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition font-mono uppercase"
          />
          <button
            type="button"
            onClick={handleJoin}
            disabled={!codeInput.trim()}
            className="bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition"
          >
            Join
          </button>
        </div>
        {infoMessage && (
          <p className="text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 rounded-lg px-3 py-2">
            {infoMessage}
          </p>
        )}
      </div>
    </div>
  );
}

export function StudentFacultyView() {
  const { user } = useAuthStore();
  const gradYear = user?.grad_year ?? 0;

  const { data, isLoading, isError } = useQuery<FacultyGroup[]>({
    queryKey: ['available-groups', gradYear],
    queryFn: () =>
      api.get<{ groups: FacultyGroup[] }>(`/api/evaluations/groups/available?year=${gradYear}`)
        .then((res) => res.groups),
    enabled: gradYear >= 3,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white">My Faculty</h2>
        <div className="space-y-3">
          {[...Array(2)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="glass rounded-xl p-6 text-center">
        <p className="text-red-400 text-sm">Failed to load faculty groups. Please try again.</p>
      </div>
    );
  }

  const groups = data ?? [];

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-white">My Faculty</h2>

      {groups.length === 0 ? (
        <div className="glass rounded-2xl p-10 text-center space-y-4">
          <GraduationCap size={40} className="text-gray-600 mx-auto" aria-hidden="true" />
          <p className="text-gray-400 text-sm">No faculty groups available for your batch yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((g) => <FacultyGroupCard key={g.id} group={g} />)}
        </div>
      )}
    </div>
  );
}
