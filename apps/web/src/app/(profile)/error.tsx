'use client'

import Link from 'next/link'

export default function ProfileError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <h2 className="text-text-primary mb-2 text-lg font-semibold">Couldn&apos;t load profile</h2>
      <p className="text-text-secondary mb-6 text-sm">
        Something went wrong while loading this profile. Please try again.
      </p>
      {error.digest && (
        <p className="text-text-muted mb-4 text-xs">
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
          href="/"
          className="border-border-default text-text-primary hover:bg-surface-subtle rounded-lg border px-4 py-2 text-sm font-medium"
        >
          Go home
        </Link>
      </div>
    </main>
  )
}
