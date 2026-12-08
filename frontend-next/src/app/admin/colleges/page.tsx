// ================================================================
// Admin — Colleges page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Colleges — Admin',
  robots: { index: false, follow: false },
};

const AdminColleges = dynamic(() =>
  import('@/components/features/admin/AdminColleges').then((m) => ({ default: m.AdminColleges }))
);

export default function AdminCollegesPage() {
  return <AdminColleges />;
}
