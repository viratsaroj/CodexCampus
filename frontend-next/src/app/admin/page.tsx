// ================================================================
// CodexCampus — Admin Root Page (redirects to /admin/overview)
// ================================================================
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Admin — CodexCampus',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  redirect('/admin/overview');
}
