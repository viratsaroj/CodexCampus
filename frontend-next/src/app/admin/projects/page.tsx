// ================================================================
// Admin — Projects page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Projects — Admin',
  robots: { index: false, follow: false },
};

const AdminProjects = dynamic(() =>
  import('@/components/features/admin/AdminProjects').then((m) => ({ default: m.AdminProjects }))
);

export default function AdminProjectsPage() {
  return <AdminProjects />;
}
