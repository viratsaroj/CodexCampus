/**
 * Shared application configuration helpers.
 *
 * Single source of truth for runtime values used across
 * Server Actions, Route Handlers, and Server Components.
 */

/**
 * Resolved app origin — evaluated at request time (inside functions) so
 * VERCEL_URL is available as a runtime env var on Vercel serverless.
 *
 * Priority:
 * 1. NEXT_PUBLIC_APP_URL (explicitly set by the developer)
 * 2. VERCEL_URL (auto-set by Vercel on every deployment)
 * 3. Hardcoded production fallback
 */
export function getAppUrl(): string {
  return (
    process.env['NEXT_PUBLIC_APP_URL'] ??
    (process.env['VERCEL_URL'] ? `https://${process.env['VERCEL_URL']}` : 'https://codexcampus.com')
  )
}

/**
 * HTML-escape a string to prevent XSS in email templates.
 * Covers the OWASP-recommended minimum set of characters.
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
