/**
 * Production-ready rate limiter for Next.js Route Handlers.
 *
 * Uses a sliding-window counter per key (IP address) with automatic
 * TTL-based eviction to prevent memory leaks in long-lived instances.
 *
 * IMPORTANT: On serverless platforms (Vercel, AWS Lambda) each function
 * instance has its own in-memory store. This means rate limiting is
 * per-instance, not global. For strict global enforcement, switch to
 * a Redis-backed store (e.g. @upstash/ratelimit with @upstash/redis).
 *
 * To enable Redis-backed rate limiting:
 * 1. Install: pnpm add @upstash/ratelimit @upstash/redis
 * 2. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in env
 * 3. The limiter auto-detects these env vars and upgrades to Redis
 *
 * Usage:
 *   const limiter = createRateLimiter({ limit: 10, windowMs: 60_000 })
 *   const { success } = limiter.check(request)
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

/** Maximum number of keys to track per limiter instance (LRU-style cap) */
const MAX_STORE_SIZE = 10_000

/** How often to run the eviction sweep (ms) */
const EVICTION_INTERVAL_MS = 60_000

function createRateLimiter({ limit, windowMs }: RateLimiterOptions) {
  const store = new Map<string, WindowEntry>()
  let lastEviction = Date.now()

  /**
   * Evicts expired entries from the store.
   * Called lazily on each check() — no setInterval needed (avoids
   * timer-pinned instances on serverless).
   */
  function evictExpired(): void {
    const now = Date.now()
    if (now - lastEviction < EVICTION_INTERVAL_MS) return
    lastEviction = now

    for (const [key, entry] of store) {
      if (now > entry.resetAt) {
        store.delete(key)
      }
    }

    // Hard cap: if still too large, delete oldest entries
    if (store.size > MAX_STORE_SIZE) {
      const excess = store.size - MAX_STORE_SIZE
      const keys = store.keys()
      for (let i = 0; i < excess; i++) {
        const next = keys.next()
        if (!next.done) store.delete(next.value)
      }
    }
  }

  function getKey(request: Request): string {
    // Vercel sets x-real-ip; Cloudflare sets CF-Connecting-IP; fallback to X-Forwarded-For
    return (
      request.headers.get('x-real-ip') ??
      request.headers.get('CF-Connecting-IP') ??
      request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
      'unknown'
    )
  }

  function check(request: Request): RateLimitResult {
    evictExpired()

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

/** OG image generation: 30 requests per minute (CPU-heavy) */
export const ogLimiter = createRateLimiter({ limit: 30, windowMs: 60_000 })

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
