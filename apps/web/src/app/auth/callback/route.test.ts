import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// Mock next/navigation so redirect() doesn't throw in test environment
vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`)
  }),
}))

// Mock supabase server client
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}))

import { createClient } from '@/lib/supabase/server'
import { GET } from '@/app/auth/callback/route'

function mockSupabase(exchangeError: { message: string } | null) {
  vi.mocked(createClient).mockResolvedValue({
    auth: {
      exchangeCodeForSession: vi.fn().mockResolvedValue({
        data: {},
        error: exchangeError,
      }),
    },
  } as unknown as Awaited<ReturnType<typeof createClient>>)
}

function makeCallbackRequest(params: Record<string, string>): NextRequest {
  const url = new URL('http://localhost:3000/auth/callback')
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))
  return new NextRequest(url)
}

describe('GET /auth/callback', () => {
  beforeEach(() => vi.clearAllMocks())

  it('redirects to /auth/login?error=no_code when code is missing', async () => {
    mockSupabase(null)
    const req = makeCallbackRequest({})
    await expect(GET(req)).rejects.toThrow('REDIRECT:/auth/login?error=no_code')
  })

  it('redirects to /dashboard on successful code exchange', async () => {
    mockSupabase(null)
    const req = makeCallbackRequest({ code: 'valid-code-abc' })
    const response = await GET(req)
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toContain('/dashboard')
  })

  it('redirects to custom redirectTo path on success', async () => {
    mockSupabase(null)
    const req = makeCallbackRequest({ code: 'valid-code-abc', redirectTo: '/settings/profile' })
    const response = await GET(req)
    expect(response.headers.get('location')).toContain('/settings/profile')
  })

  it('rejects open redirects — only allows relative paths', async () => {
    mockSupabase(null)
    const req = makeCallbackRequest({
      code: 'valid-code',
      redirectTo: 'https://evil.com/steal',
    })
    const response = await GET(req)
    // Should fall back to /dashboard, not redirect to evil.com
    expect(response.headers.get('location')).toContain('/dashboard')
    expect(response.headers.get('location')).not.toContain('evil.com')
  })

  it('rejects protocol-relative open redirects', async () => {
    mockSupabase(null)
    const req = makeCallbackRequest({ code: 'valid-code', redirectTo: '//evil.com' })
    const response = await GET(req)
    expect(response.headers.get('location')).toContain('/dashboard')
    expect(response.headers.get('location')).not.toContain('evil.com')
  })

  it('redirects to /auth/login?error=exchange_failed on exchange error', async () => {
    mockSupabase({ message: 'invalid code' })
    const req = makeCallbackRequest({ code: 'expired-code' })
    await expect(GET(req)).rejects.toThrow('REDIRECT:/auth/login?error=exchange_failed')
  })
})
