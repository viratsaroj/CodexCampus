import Link from 'next/link'

const SOCIAL_LINKS = [
  {
    name: 'X (Twitter)',
    href: 'https://x.com/codexcampushq',
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="h-4 w-4"
      >
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622 5.911-5.622Zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: 'https://instagram.com/codexcampushq',
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="h-4 w-4"
      >
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069ZM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0Zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881Z" />
      </svg>
    ),
  },
  {
    name: 'LinkedIn',
    href: 'https://linkedin.com/company/codexcampushq',
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="h-4 w-4"
      >
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286ZM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065Zm1.782 13.019H3.555V9h3.564v11.452ZM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003Z" />
      </svg>
    ),
  },
  {
    name: 'Threads',
    href: 'https://threads.net/@codexcampushq',
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 192 192"
        fill="currentColor"
        aria-hidden="true"
        className="h-4 w-4"
      >
        <path d="M141.537 88.988a66.667 66.667 0 0 0-2.518-1.143c-1.482-27.307-16.403-42.94-41.457-43.1h-.34c-14.986 0-27.449 6.396-35.12 18.036l13.779 9.452c5.73-8.695 14.724-10.548 21.348-10.548h.229c8.249.053 14.474 2.452 18.503 7.129 2.932 3.405 4.893 8.111 5.864 14.05-7.314-1.243-15.224-1.626-23.68-1.14-23.82 1.371-39.134 15.264-38.105 34.568.522 9.792 5.4 18.216 13.735 23.719 7.047 4.652 16.124 6.927 25.557 6.412 12.458-.683 22.231-5.436 29.049-14.127 5.178-6.6 8.453-15.153 9.899-25.93 5.937 3.583 10.337 8.298 12.767 13.966 4.132 9.635 4.373 25.468-8.546 38.376-11.319 11.308-24.925 16.2-45.488 16.351-22.809-.169-40.06-7.484-51.275-21.742C35.236 139.966 29.808 120.682 29.605 96c.203-24.682 5.63-43.966 16.133-57.317C56.954 24.425 74.206 17.11 97.015 16.94c22.975.17 40.526 7.52 52.171 21.847 5.68 6.964 9.986 15.69 12.838 25.967l16.166-4.324c-3.44-12.68-8.853-23.606-16.219-32.668C147.036 10.646 125.202 1.247 97.09 1.028h-.113C68.962 1.248 47.054 10.676 32.76 27.98 19.883 43.57 13.21 65.52 13.001 95.985v.03c.21 30.465 6.883 52.414 19.76 68.006 14.294 17.303 36.202 26.731 63.228 26.952h.113c23.992-.198 41.063-6.456 55.034-20.411 18.49-18.471 17.952-41.59 11.86-55.808-4.262-9.927-12.408-18.007-22.459-23.766Zm-39.166 39.605c-10.428.587-21.263-4.097-21.808-14.136-.398-7.454 5.325-15.788 22.498-16.789a94.56 94.56 0 0 1 5.627-.173c6.199 0 11.986.602 17.271 1.761-1.967 24.502-13.933 28.74-23.588 29.337Z" />
      </svg>
    ),
  },
] as const

export default function Footer() {
  return (
    <footer className="border-border-default bg-surface-subtle border-t">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          {/* Brand + contact */}
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <span className="text-text-primary text-sm font-semibold">CodexCampus</span>
            <a
              href="mailto:team@codexcampus.com"
              className="text-text-muted hover:text-text-secondary text-xs transition-colors"
            >
              team@codexcampus.com
            </a>
          </div>

          {/* Social icons */}
          <div className="flex items-center gap-4">
            {SOCIAL_LINKS.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={link.name}
                className="text-text-muted hover:text-text-primary transition-colors"
              >
                {link.icon}
              </Link>
            ))}
          </div>

          {/* Legal + Copyright */}
          <div className="flex flex-col items-center gap-1 sm:items-end">
            <div className="flex gap-3">
              <Link
                href="/legal/terms"
                className="text-text-muted hover:text-text-secondary text-xs transition-colors"
              >
                Terms
              </Link>
              <Link
                href="/legal/privacy"
                className="text-text-muted hover:text-text-secondary text-xs transition-colors"
              >
                Privacy
              </Link>
            </div>
            <p className="text-text-muted text-xs">© {new Date().getFullYear()} CodexCampus</p>
          </div>
        </div>
      </div>
    </footer>
  )
}
