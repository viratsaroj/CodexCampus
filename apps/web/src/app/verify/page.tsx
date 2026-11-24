import type { Metadata } from 'next'
import Link from 'next/link'
import { BADGE_TIERS } from '@/constants/badges'
import { BadgeIcon } from '@/components/ui/BadgeIcon'

export const metadata: Metadata = {
  title: 'What "Verified" Means',
  description:
    'CodexCampus verification levels explained — from account sign-in to AI comprehension logs with git-commit proof.',
}

export default function VerifyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="mb-10 text-center">
        <h1 className="mb-3 text-3xl font-bold text-text-primary">
          What &ldquo;Verified&rdquo; Means
        </h1>
        <p className="mx-auto max-w-xl text-base text-text-secondary">
          Every badge on CodexCampus is backed by automated, cryptographic, or publicly verifiable
          evidence — not a self-report.
        </p>
      </div>

      <div className="space-y-5">
        {BADGE_TIERS.map((tier) => (
          <article
            key={tier.tier}
            className="flex items-start gap-5 rounded-xl border border-border-default bg-surface-base p-6"
          >
            <BadgeIcon tier={tier.tier} size="lg" />
            <div>
              <div className="mb-1 flex items-center gap-2">
                <h2 className="text-base font-semibold text-text-primary">{tier.label}</h2>
                <span className="text-xs text-text-muted">Level {tier.tier}</span>
              </div>
              <p className="text-sm leading-relaxed text-text-secondary">{tier.description}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-12 rounded-xl border border-brand-200 bg-brand-50 p-6 text-center">
        <p className="mb-4 text-sm text-brand-800">
          Ready to build your verified portfolio?
        </p>
        <Link
          href="/auth/login"
          className="inline-block rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Get started free →
        </Link>
      </div>
    </main>
  )
}
