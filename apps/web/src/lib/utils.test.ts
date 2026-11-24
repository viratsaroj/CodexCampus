import { describe, it, expect } from 'vitest'
import { cn } from '@/lib/utils'

describe('cn()', () => {
  it('merges class names', () => {
    expect(cn('px-4', 'py-2')).toBe('px-4 py-2')
  })

  it('handles conditional classes', () => {
    expect(cn('base', true && 'active', false && 'inactive')).toBe('base active')
  })

  it('resolves Tailwind conflicts — last value wins', () => {
    expect(cn('px-4', 'px-8')).toBe('px-8')
  })

  it('handles undefined and null inputs gracefully', () => {
    expect(cn('base', undefined, null, '')).toBe('base')
  })

  it('merges with object syntax', () => {
    expect(cn({ 'font-bold': true, 'font-normal': false })).toBe('font-bold')
  })
})
