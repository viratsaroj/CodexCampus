'use client';
// ================================================================
// ProjectDetailClientFetch
// Used when the server-side fetch of /project/[id] got a 401 —
// meaning the user is logged in via a localStorage Bearer token
// (not an HttpOnly cookie). This component re-fetches the project
// client-side using that token, then hands off to ProjectDetailClient.
// ================================================================
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api, getValidToken } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { ProjectDetailClient } from '@/components/features/ProjectDetailClient';
import type { ProjectDetail } from '@/app/project/[id]/page';

interface Props {
  id: string;
}

export function ProjectDetailClientFetch({ id }: Props) {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();

  // If there's genuinely no token at all, send to login.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isAuthenticated && !getValidToken()) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
      router.push(`/?auth=1&next=/project/${id}`);
    }
  }, [isAuthenticated, id, router]);

  const { data, isLoading, isError } = useQuery<{ project: ProjectDetail }>({
    queryKey: ['project', id],
    queryFn: () => api.get(`/api/projects/${id}`),
    enabled: isAuthenticated || !!getValidToken(),
    retry: 1,
    staleTime: 30_000,
  });

  if (isLoading || (!isAuthenticated && !getValidToken())) {
    return (
      <div className="max-w-2xl mx-auto space-y-4 py-6">
        <div className="h-8 w-32 bg-slate-800 rounded-lg animate-pulse" />
        <div className="glass rounded-2xl p-6 space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-6 bg-slate-800 rounded animate-pulse" style={{ width: `${70 + (i % 3) * 10}%` }} />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !data?.project) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center space-y-3">
        <p className="text-gray-400">Could not load this project.</p>
        <button
          onClick={() => router.back()}
          className="text-sm text-cyan-400 hover:underline"
        >
          Go back
        </button>
      </div>
    );
  }

  return <ProjectDetailClient project={data.project} />;
}
