import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// Mock the Supabase middleware client so tests don't need a real Supabase instance
vi.mock('@/lib/supabase/middleware', () => ({
  createMiddlewareClient: vi.fn(),
}))

import { createMiddlewareClient } from '@/lib/supabase/middleware'
import { middleware } from '@/middleware'

function makeRequest(pathname: string): NextRequest {
  return new NextRequest(new URL(`http://localhost:3000${pathname}`))
}

function mockSupabaseUser(user: { id: string } | null) {
  const mockedCreate = vi.mocked(createMiddlewareClient)
  const mockSupabaseResponse = {
    cookies: { set: vi.fn() },
    headers: new Headers(),
    status: 200,
  }

  mockedCreate.mockReturnValue({
    supabase: {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      },
    } as unknown as ReturnType<typeof createMiddlewareClient>['supabase'],
    supabaseResponse: mockSupabaseResponse as unknown as ReturnType<
      typeof createMiddlewareClient
    >['supabaseResponse'],
  })
}

describe('middleware — route protection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('redirects unauthenticated user from /dashboard to /auth/login', async () => {
    mockSupabaseUser(null)
    const request = makeRequest('/dashboard')
    const response = await middleware(request)

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('/auth/login')
    expect(response.headers.get('location')).toContain('redirectTo=%2Fdashboard')
  })

  it('redirects unauthenticated user from /settings/profile to /auth/login', async () => {
    mockSupabaseUser(null)
    const request = makeRequest('/settings/profile')
    const response = await middleware(request)

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('/auth/login')
  })

  it('redirects authenticated user from /auth/login to /dashboard', async () => {
    mockSupabaseUser({ id: 'user-123' })
    const request = makeRequest('/auth/login')
    const response = await middleware(request)

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('/dashboard')
  })

  it('allows authenticated user to access /dashboard', async () => {
    mockSupabaseUser({ id: 'user-123' })
    const request = makeRequest('/dashboard')
    const response = await middleware(request)

    // No redirect — passes through
    expect(response.status).not.toBe(307)
  })

  it('allows unauthenticated user to access public home page', async () => {
    mockSupabaseUser(null)
    const request = makeRequest('/')
    const response = await middleware(request)

    expect(response.status).not.toBe(307)
  })
})
