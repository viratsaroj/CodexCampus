'use client';
// ================================================================
// AdminProjects — projects table with search, delete, pagination
// GET /api/admin/projects  |  DELETE /api/admin/projects/:id
// ================================================================
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FolderOpen, Search, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';

interface AdminProject {
  id: number;
  title: string;
  author_name: string;
  college_name?: string;
  status?: string;
  post_type?: string;
  created_at: string;
}

interface ProjectsResponse {
  projects: AdminProject[];
  total: number;
}

const STATUS_COLORS: Record<string, string> = {
  'Handover Ready':  'bg-emerald-500/20 text-emerald-300',
  'Need Maintainers':'bg-yellow-500/20 text-yellow-300',
  'Active FYP':      'bg-blue-500/20 text-blue-300',
};

const PAGE_SIZE = 20;

export function AdminProjects() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const params = new URLSearchParams();
  if (search) params.set('search', search);
  params.set('limit', String(PAGE_SIZE));
  params.set('offset', String(page * PAGE_SIZE));

  const { data, isLoading, isError } = useQuery<ProjectsResponse>({
    queryKey: ['admin', 'projects', search, page],
    queryFn: () => api.get(`/api/admin/projects?${params.toString()}`),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/api/admin/projects/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'projects'] });
      qc.invalidateQueries({ queryKey: ['admin', 'stats'] });
      setConfirmDelete(null);
    },
  });

  const projects = data?.projects ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  function handleSearchChange(v: string) {
    setSearch(v);
    setPage(0);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <FolderOpen size={20} className="text-cyan-400" aria-hidden="true" />
        <h1 className="text-lg font-bold text-white">Projects</h1>
        {data && <span className="text-xs text-gray-600">({total})</span>}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true" />
        <input
          type="search"
          placeholder="Search title or author…"
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="w-full bg-[#121929] border border-white/[0.07] rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
        />
      </div>

      {isError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          Failed to load projects.
        </div>
      )}

      <div className="bg-[#121929] border border-white/[0.07] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.07] bg-[#121929]">
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Author</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">College</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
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
                : projects.length === 0
                ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-gray-600 text-sm">
                        No projects found.
                      </td>
                    </tr>
                  )
                : projects.map((p, idx) => (
                    <tr
                      key={p.id}
                      className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition ${idx % 2 === 0 ? '' : 'bg-white/[0.015]'}`}
                    >
                      <td className="px-4 py-3 text-white font-medium max-w-[180px] truncate">{p.title}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">{p.author_name}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs max-w-[140px] truncate">{p.college_name ?? '—'}</td>
                      <td className="px-4 py-3">
                        {p.status ? (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[p.status] ?? 'bg-slate-700 text-gray-300'}`}>
                            {p.status}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{p.post_type ?? 'project'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                        {new Date(p.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {confirmDelete === p.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
                            <span className="text-gray-400">Confirm?</span>
                            <button
                              onClick={() => deleteMutation.mutate(p.id)}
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
                            onClick={() => setConfirmDelete(p.id)}
                            className="inline-flex items-center gap-1 text-xs text-red-500 border border-red-500/30 hover:bg-red-500/10 px-2 py-1 rounded transition"
                            aria-label={`Delete ${p.title}`}
                          >
                            <Trash2 size={12} aria-hidden="true" /> Delete
                          </button>
                        )}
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
            <span className="tabular-nums">{page + 1} / {totalPages}</span>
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
