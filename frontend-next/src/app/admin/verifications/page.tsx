// ================================================================
// Admin — Verifications page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Verifications — Admin',
  robots: { index: false, follow: false },
};

const AdminVerifications = dynamic(() =>
  import('@/components/features/admin/AdminVerifications').then((m) => ({ default: m.AdminVerifications }))
);

export default function AdminVerificationsPage() {
  return <AdminVerifications />;
}
