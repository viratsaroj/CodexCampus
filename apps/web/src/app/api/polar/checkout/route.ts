import { NextResponse } from 'next/server'

const ENABLE_BILLING = process.env['ENABLE_BILLING'] === 'true'

/**
 * POST /api/polar/checkout
 *
 * Phase 1: returns 503 behind ENABLE_BILLING flag.
 * Phase 2: creates a Polar checkout session and returns the checkout URL.
 */
export async function POST() {
  if (!ENABLE_BILLING) {
    return NextResponse.json(
      { error: 'Billing launches soon. Join the waitlist at codexcampus.com.' },
      { status: 503 },
    )
  }

  // Phase 2 implementation goes here
  return NextResponse.json({ error: 'Not implemented.' }, { status: 501 })
}
