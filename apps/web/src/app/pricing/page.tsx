import type { Metadata } from 'next'
import { POLAR_PRODUCTS } from '@/lib/polar/products'

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'CodexCampus pricing — free to get started, Pro for unlimited portfolios, Recruiter for talent search.',
}

const PLAN_ORDER = ['free', 'pro_monthly', 'recruiter_seat'] as const

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <div className="mb-12 text-center">
        <div className="mb-3 inline-flex items-center rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
          Billing launches in Phase 2
        </div>
        <h1 className="mb-3 text-3xl font-bold text-text-primary">Simple, transparent pricing</h1>
        <p className="text-base text-text-secondary">
          Start free. Upgrade when you need more. No KYB friction.
        </p>
      </div>

      {/* Pricing cards — standard 3-column SaaS layout (Jakob's Law) */}
      <div className="grid gap-6 md:grid-cols-3">
        {PLAN_ORDER.map((key) => {
          const plan = POLAR_PRODUCTS[key]
          const isPopular = key === 'pro_monthly'

          return (
            <article
              key={key}
              className={`relative flex flex-col rounded-2xl border p-6 ${
                isPopular
                  ? 'border-brand-400 bg-brand-50 shadow-elevated'
                  : 'border-border-default bg-surface-base'
              }`}
            >
              {isPopular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">
                    Most popular
                  </span>
                </div>
              )}

              <div className="mb-6">
                <h2 className="mb-1 text-lg font-bold text-text-primary">{plan.name}</h2>
                <p className="text-sm text-text-secondary">{plan.description}</p>
              </div>

              <div className="mb-6">
                <span className="text-4xl font-bold text-text-primary">
                  {plan.priceMonthly === 0 ? 'Free' : `$${plan.priceMonthly}`}
                </span>
                {plan.priceMonthly > 0 && (
                  <span className="ml-1 text-sm text-text-muted">/mo</span>
                )}
              </div>

              <ul className="mb-8 flex-1 space-y-2.5" aria-label={`${plan.name} features`}>
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-sm text-text-secondary">
                    <span className="mt-0.5 text-brand-500" aria-hidden="true">✓</span>
                    {feature}
                  </li>
                ))}
              </ul>

              <button
                disabled
                aria-label={`${plan.name} — available in Phase 2`}
                className="w-full rounded-lg border border-border-default bg-surface-muted px-4 py-2.5 text-sm font-medium text-text-muted cursor-not-allowed"
              >
                {plan.priceMonthly === 0 ? 'Current plan' : 'Coming soon'}
              </button>
            </article>
          )
        })}
      </div>

      <p className="mt-8 text-center text-xs text-text-muted">
        All prices in USD. Polar handles billing — no credit card required to get started.
      </p>
    </main>
  )
}
