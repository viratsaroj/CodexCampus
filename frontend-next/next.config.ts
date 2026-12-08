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
  // Tailwind CSS v4 is handled automatically by postcss.config.js
  // (@tailwindcss/postcss). No manual turbopack.rules needed.
};

export default nextConfig;
