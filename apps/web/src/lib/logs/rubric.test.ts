import { describe, it, expect } from 'vitest'
import { scoreRubric, type LogRubricInput } from '@/lib/logs/rubric'

function makeLog(overrides: Partial<LogRubricInput> = {}): LogRubricInput {
  return {
    title: 'Fix: Session cookie not refreshing in middleware',
    bugDescription:
      'The Supabase session cookie was not being refreshed in Server Components, causing auth.getUser() to return null on hard refreshes even though the cookie existed in the browser. This happened because the cookie mutations were applied to a stale response object.',
    initialHypothesis:
      'I initially suspected the issue was with SameSite=Lax cookie policy, since the session worked on client-side navigation but failed on hard refresh, which could indicate a cross-site context issue.',
    promptTrail: [
      {
        prompt:
          'My Next.js middleware calls supabase.auth.getUser() and it returns null on page load even though the cookie exists. Here is the middleware code. Why is getUser returning null?',
        response:
          'The issue is that your middleware is not calling supabaseResponse = NextResponse.next({ request }) BEFORE setAll() runs. Without this, the modified cookies from setAll() are not forwarded to the response, so the refreshed session token never reaches the browser.',
      },
      {
        prompt: 'So the order matters — supabaseResponse must be created before setAll() calls it?',
        response:
          'Exactly. The setAll() callback must write to the same response object that will be returned. If you create supabaseResponse after setAll() runs, it creates a fresh response without the cookie mutations.',
      },
    ],
    rootCause:
      'The root cause was cookie mutation ordering in the Supabase SSR middleware adapter. The supabaseResponse object must be created before the setAll() cookie callback runs, because setAll() writes the refreshed session cookies onto that response object. Creating it after setAll() would produce a fresh response without the mutated cookies, so the browser never received the refreshed token and the session appeared expired on the next request.',
    commitHash: 'a4f2c1d',
    ...overrides,
  }
}

describe('scoreRubric()', () => {
  it('gives a high score for a well-documented log', () => {
    const result = scoreRubric(makeLog())
    expect(result.score).toBeGreaterThanOrEqual(80)
    expect(result.passesThreshold).toBe(true)
  })

  it('gives 0 for an empty log', () => {
    const result = scoreRubric({
      title: '',
      bugDescription: '',
      initialHypothesis: '',
      promptTrail: [],
      rootCause: '',
      commitHash: null,
    })
    expect(result.score).toBe(0)
    expect(result.passesThreshold).toBe(false)
  })

  it('awards commit hash points for a valid 7-char hash', () => {
    const result = scoreRubric(makeLog({ commitHash: 'abc1234' }))
    expect(result.breakdown.commitHash).toBe(10)
  })

  it('awards commit hash points for a 40-char full hash', () => {
    const result = scoreRubric(makeLog({ commitHash: 'a'.repeat(40) }))
    expect(result.breakdown.commitHash).toBe(10)
  })

  it('gives 0 commit points for an invalid hash', () => {
    const result = scoreRubric(makeLog({ commitHash: 'not-a-hash!' }))
    expect(result.breakdown.commitHash).toBe(0)
  })

  it('gives 0 commit points for null hash', () => {
    const result = scoreRubric(makeLog({ commitHash: null }))
    expect(result.breakdown.commitHash).toBe(0)
  })

  it('scores prompt trail proportionally', () => {
    const one = scoreRubric(makeLog({ promptTrail: [makeLog().promptTrail[0]!] }))
    const five = scoreRubric(makeLog({ promptTrail: Array(5).fill(makeLog().promptTrail[0]!) }))
    expect(five.breakdown.promptTrail).toBeGreaterThan(one.breakdown.promptTrail)
  })

  it('does not exceed 100', () => {
    const result = scoreRubric(makeLog({ promptTrail: Array(10).fill(makeLog().promptTrail[0]!) }))
    expect(result.score).toBeLessThanOrEqual(100)
  })
})
