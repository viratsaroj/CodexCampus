'use client';
// ================================================================
// AdminIdeaVault — view and manage ideas in the idea_vault table
// GET  /api/admin/ideas
// POST /api/admin/ideas
// PUT  /api/admin/ideas/:id
// DELETE /api/admin/ideas/:id
// ================================================================
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock, Plus, Trash2, Pencil, X, Check } from 'lucide-react';
import { api } from '@/lib/api';

type IdeaStatus = 'idea' | 'planned' | 'in_progress' | 'shipped' | 'archived' | 'publish_requested';
type IdeaPriority = 'low' | 'medium' | 'high' | 'critical';

interface Idea {
  id: number;
  title: string;
  description: string | null;
  category: string | null;
  priority: IdeaPriority;
  status: IdeaStatus;
  tags: string | null;
  notes: string | null;
  target_release: string | null;
  created_at: string;
  updated_at: string;
}

const PRIORITY_COLORS: Record<IdeaPriority, string> = {
  low:      'bg-gray-500/20 text-gray-400',
  medium:   'bg-blue-500/20 text-blue-300',
  high:     'bg-orange-500/20 text-orange-300',
  critical: 'bg-red-500/20 text-red-400',
};

const STATUS_COLORS: Record<IdeaStatus, string> = {
  idea:              'bg-purple-500/20 text-purple-300',
  planned:           'bg-blue-500/20 text-blue-300',
  in_progress:       'bg-yellow-500/20 text-yellow-300',
  shipped:           'bg-emerald-500/20 text-emerald-300',
  archived:          'bg-gray-500/20 text-gray-500',
  publish_requested: 'bg-pink-500/20 text-pink-300',
};

const STATUS_OPTIONS: IdeaStatus[] = ['idea', 'planned', 'in_progress', 'shipped', 'archived'];
const PRIORITY_OPTIONS: IdeaPriority[] = ['low', 'medium', 'high', 'critical'];

const BLANK = { title: '', description: '', category: '', priority: 'medium' as IdeaPriority, status: 'idea' as IdeaStatus, tags: '', notes: '', target_release: '' };

export function AdminIdeaVault() {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(BLANK);

  const { data, isLoading, isError } = useQuery<{ ideas: Idea[] }>({
    queryKey: ['admin', 'ideas'],
    queryFn: () => api.get('/api/admin/ideas'),
  });

  const createMutation = useMutation({
    mutationFn: (body: typeof BLANK) => api.post('/api/admin/ideas', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'ideas'] }); setAdding(false); setForm(BLANK); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Partial<typeof BLANK> }) =>
      api.put(`/api/admin/ideas/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'ideas'] }); setEditingId(null); setForm(BLANK); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/api/admin/ideas/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'ideas'] }),
  });

  const ideas = data?.ideas ?? [];

  function startEdit(idea: Idea) {
    setEditingId(idea.id);
    setForm({
      title: idea.title,
      description: idea.description ?? '',
      category: idea.category ?? '',
      priority: idea.priority,
      status: idea.status as IdeaStatus,
      tags: idea.tags ?? '',
      notes: idea.notes ?? '',
      target_release: idea.target_release ?? '',
    });
    setAdding(false);
  }

  function cancelEdit() { setEditingId(null); setAdding(false); setForm(BLANK); }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Lock size={20} className="text-purple-400" aria-hidden="true" />
          <h1 className="text-lg font-bold text-white">IdeaVault</h1>
          {data && <span className="text-xs text-gray-600 ml-1">({ideas.length})</span>}
        </div>
        {!adding && editingId === null && (
          <button
            onClick={() => setAdding(true)}
            className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition"
          >
            <Plus size={13} /> Add Idea
          </button>
        )}
      </div>

      {isError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          Failed to load ideas.
        </div>
      )}

      {/* Add / Edit form */}
      {(adding || editingId !== null) && (
        <div className="bg-[#121929] border border-purple-500/30 rounded-xl p-5 space-y-3">
          <p className="text-xs font-semibold text-purple-300 uppercase tracking-widest">
            {adding ? 'New Idea' : 'Edit Idea'}
          </p>
          <input
            className="w-full bg-[#0b0f1a] border border-white/[0.07] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-purple-500"
            placeholder="Title *"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          />
          <textarea
            rows={3}
            className="w-full bg-[#0b0f1a] border border-white/[0.07] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none"
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <input
              className="bg-[#0b0f1a] border border-white/[0.07] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-purple-500"
              placeholder="Category"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            />
            <select
              className="bg-[#0b0f1a] border border-white/[0.07] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
              value={form.priority}
              onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value as IdeaPriority }))}
            >
              {PRIORITY_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select
              className="bg-[#0b0f1a] border border-white/[0.07] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as IdeaStatus }))}
            >
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input
              className="bg-[#0b0f1a] border border-white/[0.07] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-purple-500"
              placeholder="Tags (comma-separated)"
              value={form.tags}
              onChange={(e) => setForm((p) => ({ ...p, tags: e.target.value }))}
            />
            <input
              className="bg-[#0b0f1a] border border-white/[0.07] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-purple-500"
              placeholder="Target release"
              value={form.target_release}
              onChange={(e) => setForm((p) => ({ ...p, target_release: e.target.value }))}
            />
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={cancelEdit} className="flex items-center gap-1 text-xs text-gray-400 hover:text-white px-3 py-1.5 rounded-lg border border-white/[0.07] transition">
              <X size={12} /> Cancel
            </button>
            <button
              onClick={() => {
                if (!form.title.trim()) return;
                if (adding) createMutation.mutate(form);
                else if (editingId !== null) updateMutation.mutate({ id: editingId, body: form });
              }}
              disabled={createMutation.isPending || updateMutation.isPending || !form.title.trim()}
              className="flex items-center gap-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition"
            >
              <Check size={12} /> {adding ? 'Create' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-[#121929] border border-white/[0.07] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.07] bg-[#121929]">
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Priority</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Target Release</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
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
                : ideas.length === 0
                ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-gray-600 text-sm">
                        No ideas yet. Add one above.
                      </td>
                    </tr>
                  )
                : ideas.map((idea, idx) => (
                    <tr
                      key={idea.id}
                      className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition ${idx % 2 === 0 ? '' : 'bg-white/[0.015]'}`}
                    >
                      <td className="px-4 py-3 text-white font-medium max-w-[220px] truncate" title={idea.title}>{idea.title}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{idea.category ?? '—'}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${PRIORITY_COLORS[idea.priority]}`}>
                          {idea.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[idea.status] ?? 'bg-gray-700 text-gray-300'}`}>
                          {idea.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{idea.target_release ?? '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => startEdit(idea)}
                            className="text-gray-500 hover:text-blue-400 transition"
                            aria-label={`Edit idea ${idea.id}`}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => { if (window.confirm('Delete this idea?')) deleteMutation.mutate(idea.id); }}
                            disabled={deleteMutation.isPending}
                            className="text-gray-500 hover:text-red-400 transition disabled:opacity-40"
                            aria-label={`Delete idea ${idea.id}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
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
