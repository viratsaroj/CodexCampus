// ================================================================
// Admin — Users page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Users — Admin',
  robots: { index: false, follow: false },
};

const AdminUsers = dynamic(() =>
  import('@/components/features/admin/AdminUsers').then((m) => ({ default: m.AdminUsers }))
);

export default function AdminUsersPage() {
  return <AdminUsers />;
}
