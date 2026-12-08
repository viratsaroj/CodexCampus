// ================================================================
// CodexCampus — Explore Vault Page
// Server-side: metadata + protected (middleware.ts handles auth)
// Client rendering via ExploreVaultClient component
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Explore Vault — Browse Campus Projects',
  description: 'Search and filter campus projects by tech stack, status, department, and graduation year. Discover what your peers built.',
  robots: { index: false, follow: false }, // auth-only page
};

// Dynamically import the heavy client component to keep the initial bundle lean
const ExploreVaultClient = dynamic(
  () => import('@/components/features/ExploreVaultClient').then((m) => ({ default: m.ExploreVaultClient })),
  { loading: () => (
    <div className="flex items-center justify-center min-h-[400px]" role="status" aria-label="Loading vault">
      <div className="space-y-3 w-full">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-32 bg-slate-800 rounded-xl animate-pulse" />
        ))}
      </div>
    </div>
  ) }
);

export default function ExplorePage() {
  return <ExploreVaultClient />;
}
