'use client';
// ================================================================
// AdminExport — CSV export buttons
// GET /api/admin/export?type=users|projects|colleges
// ================================================================
import { useState } from 'react';
import { Download, FileText, Users, Building2, FolderOpen } from 'lucide-react';
import { BASE_URL, getValidToken } from '@/lib/api';

type ExportType = 'users' | 'projects' | 'colleges';

const EXPORTS: { type: ExportType; label: string; icon: React.ElementType; desc: string }[] = [
  { type: 'users',    label: 'Export Users',    icon: Users,     desc: 'All registered users — name, email, role, college, joined date.' },
  { type: 'projects', label: 'Export Projects', icon: FolderOpen,desc: 'All projects — title, author, college, status, type, date.' },
  { type: 'colleges', label: 'Export Colleges', icon: Building2, desc: 'All colleges — name, student count, faculty count, project count.' },
];

export function AdminExport() {
  const [loading, setLoading] = useState<ExportType | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExport(type: ExportType) {
    setLoading(type);
    setError(null);
    try {
      const token = getValidToken();
      const res = await fetch(`${BASE_URL}/api/admin/export?type=${type}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) {
        const json = await res.json() as { error?: string };
        throw new Error(json.error ?? `Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `codexcampus_${type}_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Download size={20} className="text-blue-400" aria-hidden="true" />
        <h1 className="text-lg font-bold text-white">Export</h1>
      </div>

      <p className="text-sm text-gray-500">
        Download platform data as CSV files. Files are generated on-demand and reflect the current database state.
      </p>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {EXPORTS.map(({ type, label, icon: Icon, desc }) => (
          <div
            key={type}
            className="bg-[#121929] border border-white/[0.07] rounded-xl p-5 flex flex-col gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0">
                <Icon size={18} className="text-blue-400" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{label}</p>
                <p className="flex items-center gap-1 text-[11px] text-gray-600 mt-0.5">
                  <FileText size={10} aria-hidden="true" /> CSV
                </p>
              </div>
            </div>
            <p className="text-xs text-gray-500 leading-relaxed flex-1">{desc}</p>
            <button
              onClick={() => handleExport(type)}
              disabled={loading !== null}
              className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
            >
              {loading === type ? (
                <>
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Download size={14} aria-hidden="true" />
                  {label} (CSV)
                </>
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
