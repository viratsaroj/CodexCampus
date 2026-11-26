'use client'

export default function SettingsError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6">
      <h2 className="text-text-primary text-xl font-semibold">Settings unavailable</h2>
      <p className="text-text-secondary text-sm">
        We couldn&apos;t load your settings. Please try again.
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
