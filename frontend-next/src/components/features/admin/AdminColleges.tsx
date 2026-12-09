'use client';
// ================================================================
// AdminColleges — sortable colleges table
// GET /api/admin/colleges
// ================================================================
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, ChevronUp, ChevronDown } from 'lucide-react';
import { api } from '@/lib/api';

interface College {
  id: number;
  college_name: string;
  student_count: number;
  faculty_count: number;
  project_count: number;
}

type SortKey = keyof Omit<College, 'id'>;

// ---- Extracted outside the render function to avoid re-creating on each render ----

function SortIcon({
  col,
  sortKey,
  sortAsc,
}: {
  col: SortKey;
  sortKey: SortKey;
  sortAsc: boolean;
}) {
  if (sortKey !== col) return <ChevronUp size={12} className="text-gray-600" />;
  return sortAsc
    ? <ChevronUp size={12} className="text-blue-400" />
    : <ChevronDown size={12} className="text-blue-400" />;
}

function TH({
  label,
  col,
  sortKey,
  sortAsc,
  onSort,
}: {
  label: string;
  col: SortKey;
  sortKey: SortKey;
  sortAsc: boolean;
  onSort: (col: SortKey) => void;
}) {
  return (
    <th
      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none hover:text-white transition"
      onClick={() => onSort(col)}
    >
      <span className="flex items-center gap-1">
        {label} <SortIcon col={col} sortKey={sortKey} sortAsc={sortAsc} />
      </span>
    </th>
  );
}

// -----------------------------------------------------------------------------------

export function AdminColleges() {
  const [sortKey, setSortKey] = useState<SortKey>('college_name');
  const [sortAsc, setSortAsc] = useState(true);

  const { data, isLoading, isError } = useQuery<{ colleges: College[] }>({
    queryKey: ['admin', 'colleges'],
    queryFn: () => api.get('/api/admin/colleges'),
  });

  const colleges = [...(data?.colleges ?? [])].sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    if (typeof av === 'string' && typeof bv === 'string')
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    return sortAsc ? (av as number) - (bv as number) : (bv as number) - (av as number);
  });

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortAsc((p) => !p);
    else { setSortKey(key); setSortAsc(true); }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Building2 size={20} className="text-purple-400" aria-hidden="true" />
        <h1 className="text-lg font-bold text-white">Colleges</h1>
        {data && <span className="text-xs text-gray-600 ml-1">({colleges.length})</span>}
      </div>

      {isError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          Failed to load colleges.
        </div>
      )}

      <div className="bg-[#121929] border border-white/[0.07] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#121929]">
              <tr className="border-b border-white/[0.07]">
                <TH label="College Name" col="college_name" sortKey={sortKey} sortAsc={sortAsc} onSort={handleSort} />
                <TH label="Students" col="student_count" sortKey={sortKey} sortAsc={sortAsc} onSort={handleSort} />
                <TH label="Faculty" col="faculty_count" sortKey={sortKey} sortAsc={sortAsc} onSort={handleSort} />
                <TH label="Projects" col="project_count" sortKey={sortKey} sortAsc={sortAsc} onSort={handleSort} />
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-white/[0.04]">
                      {Array.from({ length: 4 }).map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-4 bg-slate-800 rounded animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                : colleges.length === 0
                ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-gray-600 text-sm">
                        No colleges found.
                      </td>
                    </tr>
                  )
                : colleges.map((c, idx) => (
                    <tr
                      key={c.id}
                      className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition ${idx % 2 === 0 ? '' : 'bg-white/[0.015]'}`}
                    >
                      <td className="px-4 py-3 text-white font-medium">{c.college_name}</td>
                      <td className="px-4 py-3 text-gray-300 tabular-nums">{c.student_count}</td>
                      <td className="px-4 py-3 text-gray-300 tabular-nums">{c.faculty_count}</td>
                      <td className="px-4 py-3 text-gray-300 tabular-nums">{c.project_count}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
