'use client';
// ================================================================
// AdminRequests — College Requests + Faculty Requests tabs
// GET /api/admin/college-requests  |  /api/admin/faculty-requests
// ================================================================
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Inbox, CheckCircle, XCircle, KeyRound } from 'lucide-react';
import { api } from '@/lib/api';

type ReqStatus = 'pending' | 'approved' | 'rejected';

interface CollegeRequest {
  id: number;
  college_name: string;
  student_name: string;
  student_email: string;
  status: ReqStatus;
  created_at: string;
  domain?: string;
  message?: string;
}

interface FacultyRequest {
  id: number;
  faculty_name: string;
  faculty_email: string;
  college_name?: string;
  status: ReqStatus;
  created_at: string;
}

const STATUS_BADGES: Record<ReqStatus, string> = {
  pending:  'bg-yellow-500/20 text-yellow-300',
  approved: 'bg-emerald-500/20 text-emerald-300',
  rejected: 'bg-red-500/20 text-red-400',
};

function EmptyRow({ cols }: { cols: number }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-10 text-center text-gray-600 text-sm">
        No records found.
      </td>
    </tr>
  );
}

function SkeletonRows({ rows, cols }: { rows: number; cols: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="border-b border-white/[0.04]">
          {Array.from({ length: cols }).map((_, j) => (
            <td key={j} className="px-4 py-3">
              <div className="h-4 bg-slate-800 rounded animate-pulse" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function CollegeRequestsTab() {
  const qc = useQueryClient();

  const { data, isLoading, isError } = useQuery<{ requests: CollegeRequest[] }>({
    queryKey: ['admin', 'college-requests'],
    queryFn: () => api.get('/api/admin/requests/colleges'),
  });

  const approveMutation = useMutation({
    mutationFn: (id: number) => api.post(`/api/admin/requests/colleges/${id}/approve`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'college-requests'] }),
  });
  const rejectMutation = useMutation({
    mutationFn: (id: number) => api.post(`/api/admin/requests/colleges/${id}/reject`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'college-requests'] }),
  });

  const rows = data?.requests ?? [];

  return (
    <div className="bg-[#121929] border border-white/[0.07] rounded-xl overflow-hidden">
      {isError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm m-4">
          Failed to load college requests.
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#121929]">
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">College Name</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Requester</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? <SkeletonRows rows={4} cols={6} />
              : rows.length === 0
              ? <EmptyRow cols={6} />
              : rows.map((r, idx) => (
                  <tr
                    key={r.id}
                    className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition ${idx % 2 === 0 ? '' : 'bg-white/[0.015]'}`}
                  >
                    <td className="px-4 py-3 text-white font-medium">{r.college_name}</td>
                    <td className="px-4 py-3 text-gray-300">{r.student_name}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{r.student_email}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGES[r.status]}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                      {new Date(r.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'pending' ? (
                        <span className="inline-flex items-center gap-2">
                          <button
                            onClick={() => approveMutation.mutate(r.id)}
                            disabled={approveMutation.isPending}
                            className="inline-flex items-center gap-1 text-xs bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white px-2.5 py-1 rounded transition"
                          >
                            <CheckCircle size={12} aria-hidden="true" /> Approve
                          </button>
                          <button
                            onClick={() => rejectMutation.mutate(r.id)}
                            disabled={rejectMutation.isPending}
                            className="inline-flex items-center gap-1 text-xs bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white px-2.5 py-1 rounded transition"
                          >
                            <XCircle size={12} aria-hidden="true" /> Reject
                          </button>
                        </span>
                      ) : (
                        <span className="text-xs text-gray-600 capitalize">{r.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FacultyRequestsTab() {
  const qc = useQueryClient();

  const { data, isLoading, isError } = useQuery<{ requests: FacultyRequest[] }>({
    queryKey: ['admin', 'faculty-requests'],
    queryFn: () => api.get('/api/admin/requests/faculty'),
  });

  const issueCodeMutation = useMutation({
    mutationFn: (id: number) => api.post(`/api/admin/requests/faculty/${id}/approve`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'faculty-requests'] }),
  });
  const rejectMutation = useMutation({
    mutationFn: (id: number) => api.post(`/api/admin/requests/faculty/${id}/reject`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'faculty-requests'] }),
  });

  const rows = data?.requests ?? [];

  return (
    <div className="bg-[#121929] border border-white/[0.07] rounded-xl overflow-hidden">
      {isError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm m-4">
          Failed to load faculty requests.
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#121929]">
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Faculty Name</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">College</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? <SkeletonRows rows={4} cols={6} />
              : rows.length === 0
              ? <EmptyRow cols={6} />
              : rows.map((r, idx) => (
                  <tr
                    key={r.id}
                    className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition ${idx % 2 === 0 ? '' : 'bg-white/[0.015]'}`}
                  >
                    <td className="px-4 py-3 text-white font-medium">{r.faculty_name}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{r.faculty_email}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{r.college_name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGES[r.status]}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                      {new Date(r.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'pending' ? (
                        <span className="inline-flex items-center gap-2">
                          <button
                            onClick={() => issueCodeMutation.mutate(r.id)}
                            disabled={issueCodeMutation.isPending}
                            className="inline-flex items-center gap-1 text-xs bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white px-2.5 py-1 rounded transition"
                          >
                            <KeyRound size={12} aria-hidden="true" /> Issue Code
                          </button>
                          <button
                            onClick={() => rejectMutation.mutate(r.id)}
                            disabled={rejectMutation.isPending}
                            className="inline-flex items-center gap-1 text-xs bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white px-2.5 py-1 rounded transition"
                          >
                            <XCircle size={12} aria-hidden="true" /> Reject
                          </button>
                        </span>
                      ) : (
                        <span className="text-xs text-gray-600 capitalize">{r.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminRequests() {
  const [tab, setTab] = useState<'college' | 'faculty'>('college');

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Inbox size={20} className="text-yellow-400" aria-hidden="true" />
        <h1 className="text-lg font-bold text-white">Requests</h1>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 bg-[#121929] border border-white/[0.07] rounded-xl p-1 w-fit">
        {(['college', 'faculty'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition capitalize ${
              tab === t
                ? 'bg-blue-600/20 text-blue-300 border border-blue-600/30'
                : 'text-gray-400 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            {t === 'college' ? 'College Requests' : 'Faculty Requests'}
          </button>
        ))}
      </div>

      {tab === 'college' ? <CollegeRequestsTab /> : <FacultyRequestsTab />}
    </div>
  );
}
