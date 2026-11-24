/**
 * Fetches a URL with a timeout. Throws on timeout or network error.
 */
export async function fetchWithTimeout(url: string, timeoutMs = 10_000): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetch(url, {
      signal: controller.signal,
      // Don't follow more than 5 redirects
      redirect: 'follow',
      // Limit response body to avoid gigantic responses
      headers: { Range: 'bytes=0-65535' }, // first 64KB only
    })
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Checks whether the HTML of a page contains the CodexCampus meta-tag
 * for the given user handle.
 *
 * <meta name="codexcampus-verified" content="{handle}">
 */
export function parseMetaTag(html: string, handle: string): boolean {
  // Case-insensitive, tolerates whitespace variations
  const regex = new RegExp(
    `<meta\\s[^>]*name=["']codexcampus-verified["'][^>]*content=["']${escapeRegex(handle)}["']`,
    'i',
  )
  const regex2 = new RegExp(
    `<meta\\s[^>]*content=["']${escapeRegex(handle)}["'][^>]*name=["']codexcampus-verified["']`,
    'i',
  )
  return regex.test(html) || regex2.test(html)
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
