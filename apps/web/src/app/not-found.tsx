'use client'

import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-24">
      <div className="max-w-md text-center">
        <p className="text-brand-600 mb-2 text-6xl font-bold">404</p>
        <h1 className="text-text-primary mb-3 text-2xl font-bold">Page not found</h1>
        <p className="text-text-secondary mb-8 text-sm">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="bg-brand-600 hover:bg-brand-700 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            Go home
          </Link>
          <Link
            href="/dashboard"
            className="border-border-default text-text-primary hover:bg-surface-subtle rounded-lg border px-5 py-2.5 text-sm font-semibold transition-colors"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </main>
  )
}
