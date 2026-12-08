'use client';
// ================================================================
// AdminUsers — users table with search, role filter, delete, pagination
// GET /api/admin/users  |  DELETE /api/admin/users/:id
// PUT /api/admin/users/:id/verify — grant/revoke verification tick
// ================================================================
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Search, Trash2, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { api } from '@/lib/api';
import type { UserRole } from '@/types';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';

interface AdminUser {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  college_name?: string;
  created_at: string;
  is_verified?: boolean;
  verification_type?: 'blue' | 'gold' | null;
}

interface UsersResponse {
  users: AdminUser[];
  total: number;
}

const ROLE_COLORS: Record<string, string> = {
  student:    'bg-blue-500/20 text-blue-300',
  faculty:    'bg-purple-500/20 text-purple-300',
  superadmin: 'bg-yellow-500/20 text-yellow-300',
};

const PAGE_SIZE = 20;

export function AdminUsers() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<'all' | UserRole>('all');
  const [page, setPage] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  // For the grant-tick dropdown: tracks which user row has the dropdown open
  const [grantOpen, setGrantOpen] = useState<number | null>(null);

  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (role !== 'all') params.set('role', role);
  params.set('limit', String(PAGE_SIZE));
  params.set('offset', String(page * PAGE_SIZE));

  const { data, isLoading, isError } = useQuery<UsersResponse>({
    queryKey: ['admin', 'users', search, role, page],
    queryFn: () => api.get(`/api/admin/users?${params.toString()}`),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/api/admin/users/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['admin', 'stats'] });
      setConfirmDelete(null);
    },
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, is_verified, verification_type }: { id: number; is_verified: boolean; verification_type: 'blue' | 'gold' | null }) =>
      api.put(`/api/admin/users/${id}/verify`, { is_verified, verification_type }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['admin', 'verifications'] });
      setGrantOpen(null);
    },
  });

  const users = data?.users ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  function handleSearchChange(v: string) {
    setSearch(v);
    setPage(0);
  }
  function handleRoleChange(v: 'all' | UserRole) {
    setRole(v);
    setPage(0);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Users size={20} className="text-blue-400" aria-hidden="true" />
        <h1 className="text-lg font-bold text-white">Users</h1>
        {data && <span className="text-xs text-gray-600">({total})</span>}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search name or email…"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full bg-[#121929] border border-white/[0.07] rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
          />
        </div>
        <select
          value={role}
          onChange={(e) => handleRoleChange(e.target.value as 'all' | UserRole)}
          className="bg-[#121929] border border-white/[0.07] rounded-lg px-3 py-2 text-sm text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
        >
          <option value="all">All Roles</option>
          <option value="student">Student</option>
          <option value="faculty">Faculty</option>
          <option value="superadmin">Superadmin</option>
        </select>
      </div>

      {isError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          Failed to load users.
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
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">College</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Joined</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tick</th>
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
                : users.length === 0
                ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-gray-600 text-sm">
                        No users found.
                      </td>
                    </tr>
                  )
                : users.map((u, idx) => (
                    <tr
                      key={u.id}
                      className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition ${idx % 2 === 0 ? '' : 'bg-white/[0.015]'}`}
                    >
                      <td className="px-4 py-3 text-white font-medium whitespace-nowrap">{u.full_name}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{u.email}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[u.role] ?? 'bg-gray-700 text-gray-300'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs max-w-[140px] truncate">{u.college_name ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>

                      {/* Tick column */}
                      <td className="px-4 py-3">
                        {u.is_verified && u.verification_type
                          ? <VerifiedBadge type={u.verification_type} size={16} />
                          : <span className="text-gray-700 text-xs">—</span>}
                      </td>

                      {/* Actions column */}
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2 justify-end">
                          {/* Grant / Revoke tick */}
                          {u.is_verified ? (
                            <button
                              onClick={() => verifyMutation.mutate({ id: u.id, is_verified: false, verification_type: null })}
                              disabled={verifyMutation.isPending}
                              className="inline-flex items-center gap-1 text-xs text-red-400 border border-red-500/30 hover:bg-red-500/10 px-2 py-1 rounded transition disabled:opacity-50"
                              aria-label={`Revoke tick for ${u.full_name}`}
                            >
                              Revoke
                            </button>
                          ) : (
                            <div className="relative">
                              <button
                                onClick={() => setGrantOpen(grantOpen === u.id ? null : u.id)}
                                className="inline-flex items-center gap-1 text-xs text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/10 px-2 py-1 rounded transition"
                                aria-label={`Grant tick to ${u.full_name}`}
                              >
                                Grant <ChevronDown size={11} aria-hidden="true" />
                              </button>
                              {grantOpen === u.id && (
                                <div className="absolute right-0 top-full mt-1 z-20 bg-[#1a2540] border border-white/[0.1] rounded-lg shadow-xl py-1 min-w-[110px]">
                                  <button
                                    onClick={() => verifyMutation.mutate({ id: u.id, is_verified: true, verification_type: 'blue' })}
                                    disabled={verifyMutation.isPending}
                                    className="w-full text-left px-3 py-1.5 text-xs text-blue-300 hover:bg-blue-500/10 transition flex items-center gap-2"
                                  >
                                    <VerifiedBadge type="blue" size={13} /> Blue Tick
                                  </button>
                                  <button
                                    onClick={() => verifyMutation.mutate({ id: u.id, is_verified: true, verification_type: 'gold' })}
                                    disabled={verifyMutation.isPending}
                                    className="w-full text-left px-3 py-1.5 text-xs text-yellow-300 hover:bg-yellow-500/10 transition flex items-center gap-2"
                                  >
                                    <VerifiedBadge type="gold" size={13} /> Gold Tick
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Delete */}
                          {confirmDelete === u.id ? (
                            <span className="inline-flex items-center gap-2 text-xs">
                              <span className="text-gray-400">Confirm?</span>
                              <button
                                onClick={() => deleteMutation.mutate(u.id)}
                                disabled={deleteMutation.isPending}
                                className="text-red-400 hover:text-red-300 font-medium"
                              >
                                Yes
                              </button>
                              <button
                                onClick={() => setConfirmDelete(null)}
                                className="text-gray-500 hover:text-gray-300"
                              >
                                No
                              </button>
                            </span>
                          ) : (
                            <button
                              onClick={() => setConfirmDelete(u.id)}
                              className="inline-flex items-center gap-1 text-xs text-red-500 border border-red-500/30 hover:bg-red-500/10 px-2 py-1 rounded transition"
                              aria-label={`Delete ${u.full_name}`}
                            >
                              <Trash2 size={12} aria-hidden="true" /> Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>{page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 0}
              className="p-1.5 rounded hover:bg-white/[0.05] disabled:opacity-30 transition"
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="tabular-nums">
              {page + 1} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages - 1}
              className="p-1.5 rounded hover:bg-white/[0.05] disabled:opacity-30 transition"
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
