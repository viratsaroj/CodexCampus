'use client';
// Global error boundary — catches unhandled errors in the route tree
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] text-center space-y-6">
      <h2 className="text-2xl font-bold text-white">Something went wrong</h2>
      <p className="text-gray-400 max-w-md">
        An unexpected error occurred. Please try again or contact us at{' '}
        <a href="mailto:codexcampushq@gmail.com" className="text-cyan-400 hover:underline">
          codexcampushq@gmail.com
        </a>
      </p>
      <button
        onClick={reset}
        className="bg-cyan-500/20 text-cyan-300 px-6 py-3 rounded-lg hover:bg-cyan-500/40 transition font-medium"
      >
        Try again
      </button>
    </div>
  );
}
