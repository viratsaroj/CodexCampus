// 404 Not Found page
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] text-center space-y-6">
      <span className="text-8xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">
        404
      </span>
      <h2 className="text-2xl font-bold text-white">Page Not Found</h2>
      <p className="text-gray-400 max-w-md">
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <div className="flex gap-3">
        <Link href="/" className="bg-cyan-500/20 text-cyan-300 px-6 py-3 rounded-lg hover:bg-cyan-500/40 transition font-medium">
          Go Home
        </Link>
        <Link href="/explore" className="bg-slate-800 text-gray-300 px-6 py-3 rounded-lg hover:bg-slate-700 transition font-medium">
          Explore Vault
        </Link>
      </div>
    </div>
  );
}
