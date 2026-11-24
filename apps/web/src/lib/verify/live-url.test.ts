import { describe, it, expect } from 'vitest'
import { parseMetaTag } from '@/lib/verify/live-url'

describe('parseMetaTag()', () => {
  it('detects the meta-tag with name before content', () => {
    const html = `<html><head><meta name="codexcampus-verified" content="virat-dev"></head></html>`
    expect(parseMetaTag(html, 'virat-dev')).toBe(true)
  })

  it('detects the meta-tag with content before name', () => {
    const html = `<html><head><meta content="alice-chen" name="codexcampus-verified"></head></html>`
    expect(parseMetaTag(html, 'alice-chen')).toBe(true)
  })

  it('is case-insensitive on attribute names', () => {
    const html = `<html><head><meta NAME="CODEXCAMPUS-VERIFIED" CONTENT="virat-dev"></head></html>`
    expect(parseMetaTag(html, 'virat-dev')).toBe(true)
  })

  it('returns false when handle does not match', () => {
    const html = `<html><head><meta name="codexcampus-verified" content="someone-else"></head></html>`
    expect(parseMetaTag(html, 'virat-dev')).toBe(false)
  })

  it('returns false when meta-tag is absent', () => {
    const html = `<html><head><title>My Portfolio</title></head></html>`
    expect(parseMetaTag(html, 'virat-dev')).toBe(false)
  })

  it('is not fooled by partial handle matches', () => {
    const html = `<html><head><meta name="codexcampus-verified" content="virat-dev-extra"></head></html>`
    expect(parseMetaTag(html, 'virat-dev')).toBe(false)
  })

  it('handles XSS attempt in handle safely', () => {
    // Even if handle has regex characters, it should not throw
    const html = `<html><head></head></html>`
    expect(() => parseMetaTag(html, '.*')).not.toThrow()
    expect(parseMetaTag(html, '.*')).toBe(false)
  })
})
