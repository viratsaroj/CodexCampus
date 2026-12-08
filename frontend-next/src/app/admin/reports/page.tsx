// ================================================================
// Admin — Reports page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Reports — Admin',
  robots: { index: false, follow: false },
};

const AdminReports = dynamic(() =>
  import('@/components/features/admin/AdminReports').then((m) => ({ default: m.AdminReports }))
);

export default function AdminReportsPage() {
  return <AdminReports />;
}
