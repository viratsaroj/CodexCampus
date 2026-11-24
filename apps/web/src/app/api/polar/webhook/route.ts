import { NextResponse, type NextRequest } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'

const ENABLE_BILLING = process.env['ENABLE_BILLING'] === 'true'

/**
 * POST /api/polar/webhook
 *
 * Receives Polar webhook events.
 * Phase 1: validates signature and no-ops.
 * Phase 2: handles subscription.created, subscription.cancelled, etc.
 *
 * Security: HMAC-SHA256 signature verification using POLAR_WEBHOOK_SECRET.
 */
export async function POST(request: NextRequest) {
  const webhookSecret = process.env['POLAR_WEBHOOK_SECRET']

  if (!webhookSecret) {
    console.error('[polar/webhook] POLAR_WEBHOOK_SECRET is not set')
    return NextResponse.json({ error: 'Webhook secret not configured.' }, { status: 500 })
  }

  const rawBody = await request.text()
  const signature = request.headers.get('webhook-signature')

  if (!signature) {
    return NextResponse.json({ error: 'Missing webhook signature.' }, { status: 401 })
  }

  // Verify HMAC-SHA256 signature
  const expected = createHmac('sha256', webhookSecret).update(rawBody).digest('hex')

  const signatureBuffer = Buffer.from(signature, 'hex')
  const expectedBuffer = Buffer.from(expected, 'hex')

  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 })
  }

  // Phase 1: no-op — billing is not active
  if (!ENABLE_BILLING) {
    return NextResponse.json({ received: true, billing: 'inactive' }, { status: 200 })
  }

  // Phase 2: handle events here
  // const event = JSON.parse(rawBody)
  // switch (event.type) { ... }

  return NextResponse.json({ received: true }, { status: 200 })
}
