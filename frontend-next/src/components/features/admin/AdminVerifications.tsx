'use client';
// ================================================================
// AdminVerifications — verified users table with filter tabs + revoke
// GET /api/admin/verifications?type=blue|gold
// PUT /api/admin/users/:id/verify  { is_verified: false, verification_type: null }
// ================================================================
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, ShieldOff } from 'lucide-react';
import { api } from '@/lib/api';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';

interface VerifiedUser {
  id: number;
  full_name: string;
  email: string;
  role: string;
  verification_type: 'blue' | 'gold';
  college_name?: string;
  created_at?: string;
}

interface VerificationsResponse {
  users: VerifiedUser[];
  page: number;
  limit: number;
}

type FilterTab = 'all' | 'blue' | 'gold';

const TAB_LABELS: { key: FilterTab; label: string }[] = [
  { key: 'all',  label: 'All' },
  { key: 'blue', label: 'Blue Ticks' },
  { key: 'gold', label: 'Gold Ticks' },
];

const VERIFY_TYPE_BADGE: Record<string, string> = {
  blue: 'bg-blue-500/20 text-blue-300',
  gold: 'bg-yellow-500/20 text-yellow-300',
};

export function AdminVerifications() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<FilterTab>('all');
  const [confirmRevoke, setConfirmRevoke] = useState<number | null>(null);

  const queryParams = new URLSearchParams({ limit: '50', page: '1' });
  if (tab !== 'all') queryParams.set('type', tab);

  const { data, isLoading, isError } = useQuery<VerificationsResponse>({
    queryKey: ['admin', 'verifications', tab],
    queryFn: () => api.get(`/api/admin/verifications?${queryParams.toString()}`),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: number) =>
      api.put(`/api/admin/users/${id}/verify`, { is_verified: false, verification_type: null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'verifications'] });
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['admin', 'stats'] });
      setConfirmRevoke(null);
    },
  });

  const rows = data?.users ?? [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <BadgeCheck size={20} className="text-emerald-400" aria-hidden="true" />
        <h1 className="text-lg font-bold text-white">Verifications</h1>
        {data && <span className="text-xs text-gray-600">({rows.length})</span>}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 p-1 bg-[#121929] border border-white/[0.07] rounded-lg w-fit">
        {TAB_LABELS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => { setTab(key); setConfirmRevoke(null); }}
            className={`px-3 py-1.5 text-xs rounded-md font-medium transition ${
              tab === key
                ? 'bg-white/[0.1] text-white'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {key !== 'all' && (
              <span className="mr-1.5 inline-flex">
                <VerifiedBadge type={key} size={12} />
              </span>
            )}
            {label}
          </button>
        ))}
      </div>

      {isError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          Failed to load verifications.
        </div>
      )}

      {/* Table */}
      <div className="bg-[#121929] border border-white/[0.07] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.07] bg-[#121929]">
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Verification</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">College</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date Joined</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-white/[0.04]">
                      {Array.from({ length: 7 }).map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-4 bg-slate-800 rounded animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                : rows.length === 0
                ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-gray-600 text-sm">
                        No verified users found.
                      </td>
                    </tr>
                  )
                : rows.map((u, idx) => (
                    <tr
                      key={u.id}
                      className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition ${idx % 2 === 0 ? '' : 'bg-white/[0.015]'}`}
                    >
                      <td className="px-4 py-3 text-white font-medium whitespace-nowrap">{u.full_name}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{u.email}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs capitalize">{u.role}</td>

                      {/* Verification Type badge */}
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full font-medium ${VERIFY_TYPE_BADGE[u.verification_type] ?? 'bg-gray-700 text-gray-300'}`}>
                          <VerifiedBadge type={u.verification_type} size={12} />
                          {u.verification_type === 'gold' ? 'Gold' : 'Blue'}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-gray-400 text-xs max-w-[140px] truncate">{u.college_name ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}
                      </td>

                      {/* Revoke action */}
                      <td className="px-4 py-3 text-right">
                        {confirmRevoke === u.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
                            <span className="text-gray-400">Revoke?</span>
                            <button
                              onClick={() => revokeMutation.mutate(u.id)}
                              disabled={revokeMutation.isPending}
                              className="text-red-400 hover:text-red-300 font-medium"
                            >
                              Yes
                            </button>
                            <button
                              onClick={() => setConfirmRevoke(null)}
                              className="text-gray-500 hover:text-gray-300"
                            >
                              No
                            </button>
                          </span>
                        ) : (
                          <button
                            onClick={() => setConfirmRevoke(u.id)}
                            className="inline-flex items-center gap-1 text-xs text-orange-500 border border-orange-500/30 hover:bg-orange-500/10 px-2 py-1 rounded transition"
                            aria-label={`Revoke verification for ${u.full_name}`}
                          >
                            <ShieldOff size={12} aria-hidden="true" /> Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
