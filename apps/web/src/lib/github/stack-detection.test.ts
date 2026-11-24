import { describe, it, expect } from 'vitest'
import { detectTechStack, calculateAuthorshipPercentage } from '@/lib/github/stack-detection'

describe('detectTechStack()', () => {
  it('maps GitHub language names to stack pills', () => {
    const result = detectTechStack({ TypeScript: 50000, Python: 20000 })
    expect(result).toContain('TypeScript')
    expect(result).toContain('Python')
  })

  it('sorts by dominant language (highest byte count first)', () => {
    const result = detectTechStack({ Python: 90000, TypeScript: 10000 })
    expect(result[0]).toBe('Python')
    expect(result[1]).toBe('TypeScript')
  })

  it('adds frameworks from GitHub topics', () => {
    const result = detectTechStack({ TypeScript: 50000 }, ['react', 'nextjs'])
    expect(result).toContain('React')
    expect(result).toContain('Next.js')
  })

  it('deduplicates — does not add same framework twice', () => {
    const result = detectTechStack({ TypeScript: 50000 }, ['react', 'react'])
    const reactCount = result.filter((s) => s === 'React').length
    expect(reactCount).toBe(1)
  })

  it('respects maxStacks limit', () => {
    const langs = {
      TypeScript: 1,
      Python: 2,
      Rust: 3,
      Go: 4,
      Java: 5,
      Ruby: 6,
    }
    const result = detectTechStack(langs, ['react', 'nextjs', 'postgresql', 'redis'], 5)
    expect(result).toHaveLength(5)
  })

  it('handles unknown languages gracefully', () => {
    const result = detectTechStack({ Brainfuck: 500, TypeScript: 1000 })
    expect(result).not.toContain('Brainfuck')
    expect(result).toContain('TypeScript')
  })

  it('handles empty inputs', () => {
    expect(detectTechStack({})).toEqual([])
    expect(detectTechStack({}, [])).toEqual([])
  })
})

describe('calculateAuthorshipPercentage()', () => {
  it('returns correct percentage for full authorship', () => {
    const commits = [{ author: { id: 42 } }, { author: { id: 42 } }, { author: { id: 42 } }]
    expect(calculateAuthorshipPercentage(commits, 42)).toBe(100)
  })

  it('returns correct percentage for partial authorship', () => {
    const commits = [
      { author: { id: 42 } },
      { author: { id: 99 } },
      { author: { id: 99 } },
      { author: { id: 42 } },
    ]
    expect(calculateAuthorshipPercentage(commits, 42)).toBe(50)
  })

  it('returns 0 for no authorship', () => {
    const commits = [{ author: { id: 99 } }, { author: { id: 88 } }]
    expect(calculateAuthorshipPercentage(commits, 42)).toBe(0)
  })

  it('returns 0 for empty commit list', () => {
    expect(calculateAuthorshipPercentage([], 42)).toBe(0)
  })

  it('handles null author gracefully', () => {
    const commits = [{ author: null }, { author: { id: 42 } }]
    expect(calculateAuthorshipPercentage(commits, 42)).toBe(50)
  })
})
