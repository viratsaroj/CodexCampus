// ================================================================
// CodexCampus — Department Faculty Directory Page
// Protected: auth check in client component (belt + middleware)
// Fetches GET /api/users/faculty/department with auth token
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Department Faculty — CodexCampus',
  description: 'Browse faculty members in your department.',
  robots: { index: false, follow: false },
};

const DepartmentClient = dynamic(
  () => import('@/components/features/DepartmentClient').then((m) => ({ default: m.DepartmentClient })),
  {
    loading: () => (
      <div className="flex items-center justify-center min-h-[400px]" role="status" aria-label="Loading department">
        <div className="space-y-3 w-full max-w-3xl mx-auto">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    ),
  }
);

export default function DepartmentPage() {
  return <DepartmentClient />;
}
