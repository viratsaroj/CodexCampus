// ================================================================
// CodexCampus — Add to Vault Page
// ================================================================
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

export const metadata: Metadata = {
  title: 'Add Project to Vault — CodexCampus',
  description: 'Archive your college project to the CodexCampus vault with tech details, handover notes, and documentation.',
  robots: { index: false, follow: false },
};

const AddToVaultClient = dynamic(
  () => import('@/components/features/AddToVaultClient').then((m) => ({ default: m.AddToVaultClient })),
  { loading: () => (
    <div className="flex items-center justify-center min-h-[400px]" role="status" aria-label="Loading form">
      <div className="space-y-3 w-full max-w-xl mx-auto">
        <div className="h-10 bg-slate-800 rounded-lg animate-pulse" />
        <div className="h-28 bg-slate-800/60 rounded-lg animate-pulse" />
        <div className="h-10 bg-slate-800/60 rounded-lg animate-pulse" />
      </div>
    </div>
  ) }
);

export default function AddToVaultPage() {
  return <AddToVaultClient />;
}
