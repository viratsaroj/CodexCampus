'use client'

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6">
      <h2 className="text-text-primary text-xl font-semibold">Something went wrong</h2>
      <p className="text-text-secondary text-sm">
        An unexpected error occurred. Please try again.
        {error.digest && (
          <span className="text-text-muted ml-1 font-mono text-xs">(ref: {error.digest})</span>
        )}
      </p>
      <button
        onClick={reset}
        className="bg-brand-600 hover:bg-brand-700 rounded-lg px-4 py-2 text-sm font-medium text-white"
      >
        Try again
      </button>
    </div>
  )
}
