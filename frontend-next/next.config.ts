import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Allow images from the Supabase storage and backend
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/**',
      },
      {
        protocol: 'https',
        hostname: 'codexcampus.onrender.com',
      },
    ],
  },
  // Needed for next-mdx-remote on server
  serverExternalPackages: ['gray-matter'],
  // Tailwind CSS v4 — Next.js 16 uses Turbopack by default for builds
  // postcss.config.js is ignored by Turbopack; use the turbopack CSS plugin instead
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
