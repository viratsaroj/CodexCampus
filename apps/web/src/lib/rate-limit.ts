/**
 * Simple in-memory rate limiter for Next.js Route Handlers.
 *
 * Uses a sliding-window counter per key (e.g. IP address).
 * In production, replace the in-memory store with a Redis/Upstash store
 * to work correctly across serverless function instances.
 *
 * Usage:
 *   const limiter = createRateLimiter({ limit: 10, windowMs: 60_000 })
 *   const { success } = await limiter.check(request)
 *   if (!success) return new Response('Too many requests', { status: 429 })
 */

interface RateLimiterOptions {
  /** Maximum number of requests allowed per window */
  limit: number
  /** Window size in milliseconds */
  windowMs: number
}

interface RateLimitResult {
  success: boolean
  remaining: number
  resetAt: number
}

interface WindowEntry {
  count: number
  resetAt: number
}

function createRateLimiter({ limit, windowMs }: RateLimiterOptions) {
  const store = new Map<string, WindowEntry>()

  function getKey(request: Request): string {
    // Use CF-Connecting-IP (Cloudflare) or X-Forwarded-For as fallback
    return (
      request.headers.get('CF-Connecting-IP') ??
      request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
      'unknown'
    )
  }

  function check(request: Request): RateLimitResult {
    const key = getKey(request)
    const now = Date.now()

    const entry = store.get(key)

    if (!entry || now > entry.resetAt) {
      // Start a new window
      store.set(key, { count: 1, resetAt: now + windowMs })
      return { success: true, remaining: limit - 1, resetAt: now + windowMs }
    }

    if (entry.count >= limit) {
      return { success: false, remaining: 0, resetAt: entry.resetAt }
    }

    entry.count += 1
    return { success: true, remaining: limit - entry.count, resetAt: entry.resetAt }
  }

  return { check }
}

/** Auth routes: 10 requests per minute */
export const authLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 })

/** API routes (general): 60 requests per minute */
export const apiLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 })

/** Verification routes: 5 requests per minute */
export const verifyLimiter = createRateLimiter({ limit: 5, windowMs: 60_000 })

/**
 * Returns standard rate-limit response headers.
 */
export function rateLimitHeaders(result: RateLimitResult): HeadersInit {
  return {
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
    ...(result.success
      ? {}
      : { 'Retry-After': String(Math.ceil((result.resetAt - Date.now()) / 1000)) }),
  }
}
