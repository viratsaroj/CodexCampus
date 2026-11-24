/**
 * Polar product stubs — Phase 2 gate.
 *
 * These product definitions are inactive in Phase 1 (ENABLE_BILLING=false).
 * In Phase 2, they will be used to create real Polar products and
 * configure checkout flows.
 */

export const POLAR_PRODUCTS = {
  free: {
    id: 'free',
    name: 'Free',
    description: 'Build your verified portfolio, up to 3 projects.',
    priceMonthly: 0,
    features: [
      'Up to 3 projects',
      'Verification Levels 0–3',
      'Public profile page',
      '1 Comprehension Log',
    ],
  },
  pro_monthly: {
    id: 'pro_monthly',
    name: 'Pro',
    description: 'Unlimited projects, all verification levels, full log history.',
    priceMonthly: 9,
    polarProductId: null as string | null, // set after Polar product is created
    features: [
      'Unlimited projects',
      'All Verification Levels (0–5)',
      'Unlimited Comprehension Logs',
      'AI Comprehender badge',
      'Priority support',
    ],
  },
  recruiter_seat: {
    id: 'recruiter_seat',
    name: 'Recruiter',
    description: 'Search and filter verified developer portfolios.',
    priceMonthly: 299,
    polarProductId: null as string | null,
    features: [
      'Search all verified portfolios',
      'Filter by tech stack, tier, institution',
      'Export candidate shortlists',
      'API access',
      'Dedicated account manager',
    ],
  },
} as const
