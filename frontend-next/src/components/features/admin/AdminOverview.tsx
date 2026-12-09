'use client';
// ================================================================
// AdminOverview — CodexCampusHQ overview dashboard
// GET /api/admin/stats
// Shows: KPI cards, recent registration banner, projects-by-status
// bars, and top colleges by projects table.
// ================================================================
import { useQuery } from '@tanstack/react-query';
import {
  Users, GraduationCap, FolderOpen, Building2, Globe, Inbox,
} from 'lucide-react';
import { api } from '@/lib/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface AdminStats {
  summary: {
    total_students: number;
    total_faculty: number;
    total_projects: number;
    total_colleges: number;
    registered_domains: number;
    pending_college_requests: number;
    pending_faculty_requests: number;
  };
  byStatus: { status: string; count: number }[];
  topColleges: { college_name: string; project_count: number; student_count: number }[];
  recentRegistrations: number;
}

// ── KPI card definitions ───────────────────────────────────────────────────────

const KPI_CARDS = [
  { key: 'total_students',          label: 'Students',                icon: Users,          color: 'text-cyan-400',   bg: 'bg-cyan-500/10'   },
  { key: 'total_faculty',           label: 'Faculty',                 icon: GraduationCap,  color: 'text-blue-400',   bg: 'bg-blue-500/10'   },
  { key: 'total_projects',          label: 'Projects',                icon: FolderOpen,     color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
  { key: 'total_colleges',          label: 'Colleges',                icon: Building2,      color: 'text-purple-400', bg: 'bg-purple-500/10' },
  { key: 'registered_domains',      label: 'Registered Domains',      icon: Globe,          color: 'text-teal-400',   bg: 'bg-teal-500/10'   },
  { key: 'pending_college_requests',label: 'Pending College Requests', icon: Inbox,          color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  { key: 'pending_faculty_requests',label: 'Pending Faculty Requests', icon: Inbox,          color: 'text-orange-400', bg: 'bg-orange-500/10' },
] as const;

// ── Sub-components ─────────────────────────────────────────────────────────────

function KPICard({
  label,
  value,
  Icon,
  color,
  bg,
}: {
  label: string;
  value: number;
  Icon: React.ElementType;
  color: string;
  bg: string;
}) {
  return (
    <div className="bg-[#121929] border border-white/[0.07] rounded-xl p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
        <Icon size={18} className={color} aria-hidden="true" />
      </div>
      <div>
        <p className="text-2xl font-bold text-white tabular-nums">{value.toLocaleString()}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

function StatusBar({ status, count, max }: { status: string; count: number; max: number }) {
  const pct = max > 0 ? Math.round((count / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="w-36 text-xs text-gray-300 flex-shrink-0 truncate">{status}</span>
      <div className="flex-1 bg-slate-800 rounded-full h-2 overflow-hidden">
        <div
          className="h-full rounded-full bg-cyan-400"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-gray-400 w-4 text-right flex-shrink-0">{count}</span>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export function AdminOverview() {
  const { data, isLoading, isError } = useQuery<AdminStats>({
    queryKey: ['admin', 'stats'],
    queryFn: () => api.get('/api/admin/stats'),
  });

  if (isError) {
    return (
      <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl px-4 py-3 text-sm">
        Failed to load stats. Check your connection or backend.
      </div>
    );
  }

  const summary = data?.summary;
  const byStatus = data?.byStatus ?? [];
  const topColleges = data?.topColleges ?? [];
  const maxStatus = byStatus[0] ? Number(byStatus[0].count) : 1;

  return (
    <div className="space-y-5">

      {/* ── KPI grid ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
        {isLoading
          ? Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="bg-[#121929] border border-white/[0.07] rounded-xl h-20 animate-pulse" />
            ))
          : summary
          ? KPI_CARDS.map(({ key, label, icon: Icon, color, bg }) => (
              <KPICard
                key={key}
                label={label}
                value={Number(summary[key as keyof typeof summary]) || 0}
                Icon={Icon}
                color={color}
                bg={bg}
              />
            ))
          : null}
      </div>

      {/* ── Recent registrations banner ── */}
      {!isLoading && data && data.recentRegistrations > 0 && (
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-2.5 flex items-center gap-2 text-sm text-blue-300">
          <span className="w-2 h-2 rounded-full bg-blue-400 flex-shrink-0" aria-hidden="true" />
          <strong className="font-semibold">{data.recentRegistrations}</strong>&nbsp;new registration{data.recentRegistrations !== 1 ? 's' : ''} in the last 7 days
        </div>
      )}

      {/* ── Bottom two-col section ── */}
      <div className="grid gap-4 md:grid-cols-2">

        {/* Projects by status */}
        {!isLoading && byStatus.length > 0 && (
          <div className="bg-[#121929] border border-white/[0.07] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Projects by Status</h2>
            <div className="space-y-3">
              {byStatus.map((s) => (
                <StatusBar
                  key={s.status}
                  status={s.status}
                  count={Number(s.count)}
                  max={maxStatus}
                />
              ))}
            </div>
          </div>
        )}

        {/* Top colleges by projects */}
        {!isLoading && topColleges.length > 0 && (
          <div className="bg-[#121929] border border-white/[0.07] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Top Colleges by Projects</h2>
            <ol className="space-y-2">
              {topColleges.map((c, i) => (
                <li key={c.college_name} className="flex items-center gap-3 text-sm">
                  <span className="w-5 text-gray-500 text-xs flex-shrink-0 font-mono">{i + 1}</span>
                  <span className="flex-1 text-gray-200 truncate">{c.college_name}</span>
                  <span className="text-gray-500 text-xs flex-shrink-0">
                    {Number(c.student_count)} student{Number(c.student_count) !== 1 ? 's' : ''}
                  </span>
                  <span className="text-cyan-400 text-xs font-semibold flex-shrink-0 w-14 text-right">
                    {Number(c.project_count)} proj
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Loading skeletons for bottom section */}
      {isLoading && (
        <div className="grid gap-4 md:grid-cols-2">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="bg-[#121929] border border-white/[0.07] rounded-2xl h-48 animate-pulse" />
          ))}
        </div>
      )}
    </div>
  );
}
