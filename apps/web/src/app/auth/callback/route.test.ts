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

// Mock Resend so welcome emails don't fire in tests
vi.mock('@/lib/email/resend', () => ({
  resend: { emails: { send: vi.fn().mockResolvedValue({ error: null }) } },
  EMAIL_FROM: 'CodexCampus <noreply@codexcampus.com>',
  EMAIL_REPLY_TO: 'CodexCampus <team@codexcampus.com>',
  EMAIL_SUPPORT: 'team@codexcampus.com',
}))

import { createClient } from '@/lib/supabase/server'
import { GET } from '@/app/auth/callback/route'

function mockSupabase(
  exchangeError: { message: string } | null,
  userOverride?: { email?: string; created_at?: string; last_sign_in_at?: string | null },
) {
  const user = userOverride
    ? {
        email: 'test@example.com',
        created_at: '2024-01-01T00:00:00Z',
        last_sign_in_at: '2024-01-02T00:00:00Z',
        user_metadata: {},
        ...userOverride,
      }
    : null

  vi.mocked(createClient).mockResolvedValue({
    auth: {
      exchangeCodeForSession: vi.fn().mockResolvedValue({
        data: {},
        error: exchangeError,
      }),
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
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
