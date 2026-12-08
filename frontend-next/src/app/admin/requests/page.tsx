// ================================================================
// Admin — Requests page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Requests — Admin',
  robots: { index: false, follow: false },
};

const AdminRequests = dynamic(() =>
  import('@/components/features/admin/AdminRequests').then((m) => ({ default: m.AdminRequests }))
);

export default function AdminRequestsPage() {
  return <AdminRequests />;
}
