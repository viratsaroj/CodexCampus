import type { NextConfig } from 'next'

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
              "script-src 'self' 'unsafe-inline'",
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

  // `after()` lets serverless functions run background work after the response
  // is sent. Required in Next.js 15/16 when using `after` from 'next/server'.
  experimental: {
    after: true,
  },
}

export default nextConfig
