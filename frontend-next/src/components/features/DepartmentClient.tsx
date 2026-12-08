'use client';
// ================================================================
// DepartmentClient — Department Faculty Directory
// Fetches faculty from the same department as the logged-in user
// ================================================================
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { api, getValidToken } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { FacultyCard } from '@/components/features/FacultyCard';
import type { User } from '@/types';

export function DepartmentClient() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (typeof window !== 'undefined' && !isAuthenticated && !getValidToken()) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
      router.push('/?auth=1');
    }
  }, [isAuthenticated, router]);

  const { data, isLoading, error } = useQuery<{ faculty: User[] }>({
    queryKey: ['department-faculty'],
    queryFn: () => api.get('/api/users/faculty/department'),
    enabled: isAuthenticated,
    staleTime: 60_000,
  });

  const facultyList = data?.faculty ?? [];
  const deptLabel = user?.branch ?? 'Your Department';

  if (!isAuthenticated) return null;

  return (
    <div className="max-w-4xl mx-auto">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Department Faculty</h1>
        <p className="text-sm text-gray-400 mt-1">{deptLabel}</p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-44 bg-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="glass rounded-2xl p-8 text-center text-red-400">
          Failed to load faculty. Please try again.
        </div>
      ) : facultyList.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center space-y-4">
          <Users size={40} className="text-gray-600 mx-auto" aria-hidden="true" />
          <p className="text-gray-400">No faculty found in your department yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2" aria-label="Department faculty list">
          {facultyList.map((f) => (
            <FacultyCard key={f.id} faculty={f} />
          ))}
        </div>
      )}
    </div>
  );
}
