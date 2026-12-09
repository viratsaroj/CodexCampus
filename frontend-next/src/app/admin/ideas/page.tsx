// ================================================================
// Admin — IdeaVault page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'IdeaVault — Admin',
  robots: { index: false, follow: false },
};

const AdminIdeaVault = dynamic(() =>
  import('@/components/features/admin/AdminIdeaVault').then((m) => ({ default: m.AdminIdeaVault }))
);

export default function AdminIdeasPage() {
  return <AdminIdeaVault />;
}
