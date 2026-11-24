import { describe, it, expect } from 'vitest'
import { authLimiter, apiLimiter, rateLimitHeaders } from '@/lib/rate-limit'

function makeRequest(ip: string): Request {
  return new Request('http://localhost:3000/api/test', {
    headers: { 'CF-Connecting-IP': ip },
  })
}

describe('createRateLimiter', () => {
  it('allows requests under the limit', () => {
    const req = makeRequest('10.0.0.1')
    const result = authLimiter.check(req)
    expect(result.success).toBe(true)
    expect(result.remaining).toBeGreaterThanOrEqual(0)
  })

  it('blocks requests over the limit', () => {
    const limiter = apiLimiter // 60 req/min — use a fresh IP to avoid cross-test state
    const req = makeRequest('192.168.1.100')

    // Exhaust the limit
    for (let i = 0; i < 60; i++) {
      limiter.check(req)
    }

    const result = limiter.check(req)
    expect(result.success).toBe(false)
    expect(result.remaining).toBe(0)
  })

  it('isolates different IPs', () => {
    const req1 = makeRequest('10.1.1.1')
    const req2 = makeRequest('10.1.1.2')

    // Exhaust req1
    for (let i = 0; i < 10; i++) {
      authLimiter.check(req1)
    }

    // req2 should still have capacity
    const result = authLimiter.check(req2)
    expect(result.success).toBe(true)
  })
})

describe('rateLimitHeaders', () => {
  it('includes Retry-After header when blocked', () => {
    const future = Date.now() + 30_000
    const headers = rateLimitHeaders({ success: false, remaining: 0, resetAt: future })
    expect(headers['Retry-After']).toBeDefined()
    expect(Number(headers['Retry-After'])).toBeGreaterThan(0)
  })

  it('does not include Retry-After when allowed', () => {
    const future = Date.now() + 60_000
    const headers = rateLimitHeaders({ success: true, remaining: 5, resetAt: future }) as Record<
      string,
      string
    >
    expect(headers['Retry-After']).toBeUndefined()
  })
})
