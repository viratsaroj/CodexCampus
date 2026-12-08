// ================================================================
// Admin — Overview page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Overview — Admin',
  robots: { index: false, follow: false },
};

const AdminOverview = dynamic(() =>
  import('@/components/features/admin/AdminOverview').then((m) => ({ default: m.AdminOverview }))
);

export default function AdminOverviewPage() {
  return <AdminOverview />;
}
