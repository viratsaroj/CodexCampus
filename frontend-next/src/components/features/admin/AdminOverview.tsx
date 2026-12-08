'use client';
// ================================================================
// AdminOverview — KPI dashboard cards
// GET /api/admin/stats
// ================================================================
import { useQuery } from '@tanstack/react-query';
import {
  Users, FolderOpen, Building2, Inbox, BadgeCheck, TrendingUp,
} from 'lucide-react';
import { api } from '@/lib/api';

interface AdminStats {
  total_users: number;
  total_projects: number;
  total_colleges: number;
  pending_requests: number;
  verified_users: number;
}

const KPI_CARDS = [
  { key: 'total_users',       label: 'Total Users',        icon: Users,      color: 'text-blue-400',   bg: 'bg-blue-500/10'   },
  { key: 'total_projects',    label: 'Total Projects',     icon: FolderOpen, color: 'text-cyan-400',   bg: 'bg-cyan-500/10'   },
  { key: 'total_colleges',    label: 'Colleges',           icon: Building2,  color: 'text-purple-400', bg: 'bg-purple-500/10' },
  { key: 'pending_requests',  label: 'Pending Requests',   icon: Inbox,      color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  { key: 'verified_users',    label: 'Verified Users',     icon: BadgeCheck, color: 'text-emerald-400',bg: 'bg-emerald-500/10'},
] as const;

function KPICard({
  label, value, Icon, color, bg,
}: { label: string; value: number; Icon: React.ElementType; color: string; bg: string }) {
  return (
    <div className="bg-[#121929] border border-white/[0.07] rounded-xl p-5 flex items-center gap-4">
      <div className={`w-11 h-11 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
        <Icon size={20} className={color} aria-hidden="true" />
      </div>
      <div>
        <p className="text-2xl font-bold text-white tabular-nums">{value.toLocaleString()}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

export function AdminOverview() {
  const { data, isLoading, isError } = useQuery<AdminStats>({
    queryKey: ['admin', 'stats'],
    queryFn: () => api.get('/api/admin/stats'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <TrendingUp size={20} className="text-blue-400" aria-hidden="true" />
        <h1 className="text-lg font-bold text-white">Overview</h1>
      </div>

      {isError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          Failed to load stats. Check your connection or backend.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {isLoading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-[#121929] border border-white/[0.07] rounded-xl h-20 animate-pulse" />
            ))
          : data
          ? KPI_CARDS.map(({ key, label, icon: Icon, color, bg }) => (
              <KPICard
                key={key}
                label={label}
                value={data[key] ?? 0}
                Icon={Icon}
                color={color}
                bg={bg}
              />
            ))
          : null}
      </div>
    </div>
  );
}
