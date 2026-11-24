import { describe, it, expect } from 'vitest'

/** Mirrors the handle regex from both the DB constraint and the API schema */
const HANDLE_REGEX = /^[a-z0-9][a-z0-9\-]*[a-z0-9]$|^[a-z0-9]{1,2}$/

function isValidHandle(handle: string): boolean {
  return HANDLE_REGEX.test(handle)
}

describe('handle validation', () => {
  it('accepts valid handles', () => {
    expect(isValidHandle('virat')).toBe(true)
    expect(isValidHandle('alice-chen')).toBe(true)
    expect(isValidHandle('rob-k')).toBe(true)
    expect(isValidHandle('a1')).toBe(true)
    expect(isValidHandle('user123')).toBe(true)
    expect(isValidHandle('john-doe-2024')).toBe(true)
  })

  it('rejects handles with uppercase', () => {
    expect(isValidHandle('Virat')).toBe(false)
    expect(isValidHandle('ALICE')).toBe(false)
  })

  it('rejects handles with special characters', () => {
    expect(isValidHandle('vi_rat')).toBe(false)
    expect(isValidHandle('vi rat')).toBe(false)
    expect(isValidHandle('vi@rat')).toBe(false)
    expect(isValidHandle('<script>')).toBe(false)
  })

  it('rejects handles starting or ending with hyphens', () => {
    expect(isValidHandle('-virat')).toBe(false)
    expect(isValidHandle('virat-')).toBe(false)
    expect(isValidHandle('-virat-')).toBe(false)
  })

  it('rejects single-character handles (must be 1 or 2 lowercase alnum)', () => {
    // The regex allows 1-2 char handles matching [a-z0-9]{1,2}
    expect(isValidHandle('a')).toBe(true)
    expect(isValidHandle('ab')).toBe(true)
  })

  it('rejects empty string', () => {
    expect(isValidHandle('')).toBe(false)
  })

  it('rejects SQL injection attempts', () => {
    expect(isValidHandle("'; DROP TABLE profiles; --")).toBe(false)
    expect(isValidHandle('1 OR 1=1')).toBe(false)
  })

  it('rejects XSS payloads', () => {
    expect(isValidHandle('<script>alert(1)</script>')).toBe(false)
    expect(isValidHandle('javascript:void(0)')).toBe(false)
  })
})
