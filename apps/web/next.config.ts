import type { NextConfig } from 'next'

const isProd = process.env.NODE_ENV === 'production'

// script-src: unsafe-eval is required by Next.js in development (HMR / React Fast Refresh).
// In production the compiled bundle does not need it, so we drop it.
const scriptSrc = isProd
  ? "script-src 'self' 'unsafe-inline'"
  : "script-src 'self' 'unsafe-eval' 'unsafe-inline'"

const nextConfig: NextConfig = {
  // Astro blog served at /blog via Vercel rewrite (see vercel.json)
  // No rewrites needed in next.config.ts — handled at Vercel edge

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
    ],
  },

  // Security headers (supplemented by Cloudflare Transform Rules in production)
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              scriptSrc,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: https://avatars.githubusercontent.com https://lh3.googleusercontent.com",
              // Inter and JetBrains Mono are loaded from Google Fonts (next/font inlines them, but
              // the font files themselves are fetched from fonts.gstatic.com at runtime)
              "font-src 'self' https://fonts.gstatic.com",
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
              "frame-ancestors 'none'",
            ].join('; '),
          },
        ],
      },
    ]
  },

  // Experimental features — typedRoutes enabled once all app routes are scaffolded
  // experimental: {
  //   typedRoutes: true,
  // },
}

export default nextConfig
