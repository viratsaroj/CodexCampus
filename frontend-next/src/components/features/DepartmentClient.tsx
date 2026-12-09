'use client';
// ================================================================
// DepartmentClient — Department Projects Dashboard
// Faculty view: college/dept banner, evaluation group CTA,
// stats cards, and top technologies bar chart.
// GET /api/users/faculty/department/stats
// ================================================================
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Users, BookOpen, CheckCircle, Wrench, GraduationCap, BarChart3, Plus,
} from 'lucide-react';
import { api, getValidToken } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';

interface DeptStats {
  students_registered: number;
  total_projects: number;
  handover_ready: number;
  need_improvement: number;
  active_fyps: number;
  top_technologies: { tech: string; count: number }[];
}

const STAT_CARDS = [
  {
    key: 'students_registered' as keyof DeptStats,
    label: 'Students Registered',
    icon: Users,
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/10',
  },
  {
    key: 'total_projects' as keyof DeptStats,
    label: 'Total Projects',
    icon: BookOpen,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
  },
  {
    key: 'handover_ready' as keyof DeptStats,
    label: 'Handover Ready',
    icon: CheckCircle,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
  },
  {
    key: 'need_improvement' as keyof DeptStats,
    label: 'Need Improvement',
    icon: Wrench,
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/10',
  },
  {
    key: 'active_fyps' as keyof DeptStats,
    label: 'Active FYPs',
    icon: GraduationCap,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
  },
] as const;

function StatCard({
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
        <p className="text-xs text-gray-500 leading-tight">{label}</p>
        <p className="text-2xl font-bold text-white tabular-nums">{value}</p>
      </div>
    </div>
  );
}

function TechBar({ tech, count, max }: { tech: string; count: number; max: number }) {
  const pct = max > 0 ? Math.round((count / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="w-32 text-xs text-gray-300 truncate flex-shrink-0">{tech}</span>
      <div className="flex-1 bg-slate-800 rounded-full h-2 overflow-hidden">
        <div
          className="h-full rounded-full bg-cyan-400"
          style={{ width: `${pct}%` }}
          aria-label={`${pct}%`}
        />
      </div>
      <span className="text-xs text-gray-400 w-4 text-right flex-shrink-0">{count}</span>
    </div>
  );
}

export function DepartmentClient() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (typeof window !== 'undefined' && !isAuthenticated && !getValidToken()) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
      router.push('/?auth=1');
    }
  }, [isAuthenticated, router]);

  const { data, isLoading } = useQuery<DeptStats>({
    queryKey: ['dept-stats'],
    queryFn: () => api.get('/api/users/faculty/department/stats'),
    enabled: isAuthenticated,
    staleTime: 60_000,
  });

  const collegeName = user?.college_name ?? 'Your College';
  const deptLabel   = user?.branch ?? 'Your Department';

  if (!isAuthenticated) return null;

  const topTechs = data?.top_technologies ?? [];
  const maxTech  = topTechs[0]?.count ?? 1;

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* ── Hero banner ── */}
      <div
        className="rounded-2xl p-8 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #1e2a6e 0%, #2d3cad 60%, #3b4fd8 100%)' }}
      >
        {/* Decorative circle */}
        <div
          className="absolute right-6 top-1/2 -translate-y-1/2 w-40 h-40 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #6a7fe8, transparent 70%)' }}
          aria-hidden="true"
        />
        <p className="text-xs font-semibold text-blue-200 uppercase tracking-widest mb-1">
          Department Projects
        </p>
        <h1 className="text-3xl font-extrabold text-white leading-tight">{collegeName}</h1>
        <p className="text-blue-200 mt-1">{deptLabel}</p>
      </div>

      {/* ── Evaluation group CTA (shown only to faculty) ── */}
      {user?.role === 'faculty' && (
        <div className="bg-[#121929] border border-white/[0.07] rounded-2xl p-5 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
            <GraduationCap size={18} className="text-blue-400" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-white text-sm">Set Up Your Evaluation Group</p>
            <p className="text-xs text-gray-400 mt-0.5">
              Create a group to start assigning marks. Share the code with your students so their projects are linked to you.
            </p>
          </div>
          <a
            href="/dashboard?tab=evaluations"
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-4 py-2 rounded-lg transition flex-shrink-0"
          >
            <Plus size={13} aria-hidden="true" />
            Create Evaluation Group
          </a>
        </div>
      )}

      {/* ── Stat cards ── */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-20 bg-[#121929] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {STAT_CARDS.map(({ key, label, icon: Icon, color, bg }) => (
            <StatCard
              key={key}
              label={label}
              value={data[key] as number}
              Icon={Icon}
              color={color}
              bg={bg}
            />
          ))}
        </div>
      ) : null}

      {/* ── Top technologies ── */}
      {!isLoading && topTechs.length > 0 && (
        <div className="bg-[#121929] border border-white/[0.07] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-gray-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">Top Technologies Used</h2>
          </div>
          <div className="space-y-3">
            {topTechs.map(({ tech, count }) => (
              <TechBar key={tech} tech={tech} count={count} max={maxTech} />
            ))}
          </div>
        </div>
      )}

      {!isLoading && topTechs.length === 0 && data && (
        <div className="bg-[#121929] border border-white/[0.07] rounded-2xl p-8 text-center text-gray-500 text-sm">
          No projects with technology data found in your department yet.
        </div>
      )}
    </div>
  );
}
