'use client'

import Link from 'next/link'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-6 py-16">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
        <span className="text-xl" aria-hidden="true">
          ⚠️
        </span>
      </div>
      <h2 className="text-text-primary text-lg font-semibold">Something went wrong</h2>
      <p className="text-text-secondary max-w-sm text-center text-sm">
        We couldn&apos;t load this page. This might be a temporary issue — try again or head back to
        the dashboard.
      </p>
      {error.digest && (
        <p className="text-text-muted text-xs">
          Error ID: <code className="bg-surface-muted rounded px-1.5 py-0.5">{error.digest}</code>
        </p>
      )}
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="bg-brand-600 hover:bg-brand-700 rounded-lg px-4 py-2 text-sm font-medium text-white"
        >
          Try again
        </button>
        <Link
          href="/dashboard"
          className="border-border-default text-text-primary hover:bg-surface-subtle rounded-lg border px-4 py-2 text-sm font-medium"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  )
}
