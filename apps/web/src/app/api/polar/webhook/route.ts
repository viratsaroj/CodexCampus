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
 * Security: Standard Webhooks HMAC-SHA256 verification.
 *
 * Polar follows the Standard Webhooks spec (https://www.standardwebhooks.com/).
 * Signed content  = "{webhook-id}.{webhook-timestamp}.{rawBody}"
 * Secret format   = "whsec_<base64>" (base64-encoded key).
 * Signature header= "v1,<base64_hmac>" (space-delimited if multiple, for key rotation).
 */
export async function POST(request: NextRequest) {
  const webhookSecret = process.env['POLAR_WEBHOOK_SECRET']

  if (!webhookSecret) {
    console.error('[polar/webhook] POLAR_WEBHOOK_SECRET is not set')
    return NextResponse.json({ error: 'Webhook secret not configured.' }, { status: 500 })
  }

  const rawBody = await request.text()
  const msgId = request.headers.get('webhook-id')
  const msgTimestamp = request.headers.get('webhook-timestamp')
  const signatureHeader = request.headers.get('webhook-signature')

  if (!msgId || !msgTimestamp || !signatureHeader) {
    return NextResponse.json({ error: 'Missing webhook headers.' }, { status: 401 })
  }

  // Reject stale webhooks (> 5 minutes old) to prevent replay attacks
  const tsSeconds = parseInt(msgTimestamp, 10)
  if (isNaN(tsSeconds) || Math.abs(Date.now() / 1000 - tsSeconds) > 300) {
    return NextResponse.json({ error: 'Webhook timestamp out of range.' }, { status: 401 })
  }

  // Standard Webhooks: signed content = "id.timestamp.body"
  const toSign = `${msgId}.${msgTimestamp}.${rawBody}`

  // Secret is "whsec_<base64>" — decode the base64 portion to get raw key bytes
  const secretBase64 = webhookSecret.startsWith('whsec_')
    ? webhookSecret.slice('whsec_'.length)
    : webhookSecret
  const secretBytes = Buffer.from(secretBase64, 'base64')

  const computedHmac = createHmac('sha256', secretBytes).update(toSign).digest('base64')

  // Header may contain multiple space-delimited signatures (key rotation support)
  // Accept if any one of them matches
  const signatures = signatureHeader.split(' ')
  const isValid = signatures.some((sig) => {
    // Each entry is "v1,<base64>" — strip the version prefix
    const b64 = sig.startsWith('v1,') ? sig.slice(3) : sig
    if (b64.length !== computedHmac.length) return false
    return timingSafeEqual(Buffer.from(b64), Buffer.from(computedHmac))
  })

  if (!isValid) {
    console.warn('[polar/webhook] Signature verification failed')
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
