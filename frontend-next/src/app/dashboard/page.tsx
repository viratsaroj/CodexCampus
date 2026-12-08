// ================================================================
// CodexCampus — Dashboard Page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'My Dashboard — CodexCampus',
  description: 'Your CodexCampus dashboard — profile, handed-over projects, and saved bookmarks.',
  robots: { index: false, follow: false },
};

const DashboardClient = dynamic(
  () => import('@/components/features/DashboardClient').then((m) => ({ default: m.DashboardClient })),
  { loading: () => (
    <div className="flex items-center justify-center min-h-[400px]" role="status" aria-label="Loading dashboard">
      <div className="space-y-3 w-full max-w-2xl mx-auto">
        <div className="h-24 bg-slate-800 rounded-xl animate-pulse" />
        <div className="h-16 bg-slate-800/60 rounded-xl animate-pulse" />
        <div className="h-16 bg-slate-800/60 rounded-xl animate-pulse" />
      </div>
    </div>
  ) }
);

export default function DashboardPage() {
  return <DashboardClient />;
}
