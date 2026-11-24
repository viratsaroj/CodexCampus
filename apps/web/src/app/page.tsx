import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-24">
      <div className="max-w-2xl text-center">
        <div className="mb-6 inline-flex items-center rounded-full border border-brand-200 bg-brand-50 px-4 py-1.5 text-sm font-medium text-brand-700">
          Now in early access
        </div>

        <h1 className="mb-4 text-5xl font-bold tracking-tight text-text-primary">
          Proof You Built It
        </h1>

        <p className="mb-8 text-xl text-text-secondary">
          Verified developer portfolios with AI comprehension logs. Show recruiters you don&apos;t
          just ship code — you understand it.
        </p>

        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link
            href="/auth/login"
            className="rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            Get started free
          </Link>
          <Link
            href="/verify"
            className="rounded-lg border border-border-default px-6 py-3 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-subtle"
          >
            What &quot;verified&quot; means →
          </Link>
        </div>
      </div>
    </main>
  )
}
