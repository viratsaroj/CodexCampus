'use client';
// ================================================================
// AdminReports — reports table with status management
// GET /api/admin/reports
// ================================================================
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Flag } from 'lucide-react';
import { api } from '@/lib/api';

type ReportStatus = 'open' | 'under_review' | 'resolved' | 'dismissed';

interface AdminReport {
  id: number;
  target_type: string;
  reporter_name: string;
  target_name: string | null;
  created_at: string;
  status: ReportStatus;
}

interface ReportsResponse {
  reports: AdminReport[];
}

const STATUS_COLORS: Record<ReportStatus, string> = {
  open:         'bg-yellow-500/20 text-yellow-300',
  under_review: 'bg-blue-500/20 text-blue-300',
  dismissed:    'bg-gray-500/20 text-gray-400',
  resolved:     'bg-emerald-500/20 text-emerald-300',
};

const STATUS_OPTIONS: ReportStatus[] = ['open', 'under_review', 'resolved', 'dismissed'];

export function AdminReports() {
  const qc = useQueryClient();

  const { data, isLoading, isError } = useQuery<ReportsResponse>({
    queryKey: ['admin', 'reports'],
    queryFn: () => api.get('/api/admin/reports'),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: ReportStatus }) =>
      api.put(`/api/admin/reports/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'reports'] }),
  });

  const reports = data?.reports ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Flag size={20} className="text-red-400" aria-hidden="true" />
        <h1 className="text-lg font-bold text-white">Reports</h1>
        {data && <span className="text-xs text-gray-600">({reports.length})</span>}
      </div>

      {isError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          Failed to load reports.
        </div>
      )}

      <div className="bg-[#121929] border border-white/[0.07] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.07] bg-[#121929]">
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reporter</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Subject</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Change Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="border-b border-white/[0.04]">
                      {Array.from({ length: 6 }).map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-4 bg-slate-800 rounded animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                : reports.length === 0
                ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-gray-600 text-sm">
                        No reports found.
                      </td>
                    </tr>
                  )
                : reports.map((r, idx) => (
                    <tr
                      key={r.id}
                      className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition ${idx % 2 === 0 ? '' : 'bg-white/[0.015]'}`}
                    >
                      <td className="px-4 py-3 text-gray-300 capitalize">{r.target_type}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{r.reporter_name}</td>
                      <td className="px-4 py-3 text-white text-xs max-w-[200px] truncate">{r.target_name ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                        {new Date(r.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[r.status] ?? 'bg-gray-700 text-gray-300'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <select
                          value={r.status}
                          onChange={(e) =>
                            updateStatusMutation.mutate({ id: r.id, status: e.target.value as ReportStatus })
                          }
                          disabled={updateStatusMutation.isPending}
                          className="bg-[#0b0f1a] border border-white/[0.07] rounded px-2 py-1 text-xs text-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                          aria-label={`Change status for report ${r.id}`}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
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
