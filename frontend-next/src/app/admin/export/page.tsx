// ================================================================
// Admin — Export page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Export — Admin',
  robots: { index: false, follow: false },
};

const AdminExport = dynamic(() =>
  import('@/components/features/admin/AdminExport').then((m) => ({ default: m.AdminExport }))
);

export default function AdminExportPage() {
  return <AdminExport />;
}
