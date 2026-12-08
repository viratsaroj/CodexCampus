// ================================================================
// CodexCampus — Root Layout (Server Component)
// SEO: global metadata, OG defaults, structured data, fonts
// ================================================================
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from './providers';
import { Navbar } from '@/components/layouts/Navbar';
import { Footer } from '@/components/layouts/Footer';
import { organizationSchema, webSiteSchema } from '@/lib/schemas';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

export const viewport: Viewport = {
  themeColor: '#020617',
};

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: 'CodexCampus — Campus Project Knowledge Base',
    template: '%s | CodexCampus',
  },
  description:
    'CodexCampus is a living knowledge base for college students to preserve, discover, and collaborate on campus projects. Institutional-email-gated platform for students and faculty.',
  keywords: [
    'college projects',
    'campus knowledge base',
    'student projects',
    'final year project',
    'project handover',
    'CodexCampus',
    'university projects',
    'collaborate on projects',
  ],
  authors: [{ name: 'CodexCampus', url: APP_URL }],
  creator: 'CodexCampus',
  publisher: 'CodexCampus',
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: APP_URL,
    siteName: 'CodexCampus',
    title: 'CodexCampus — Campus Project Knowledge Base',
    description:
      'Preserve, discover, and collaborate on college projects. Institutional-email-gated platform for students and faculty.',
    images: [
      {
        url: '/og-default.png',
        width: 1200,
        height: 630,
        alt: 'CodexCampus — Campus Project Knowledge Base',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@codexcampushq',
    creator: '@codexcampushq',
    title: 'CodexCampus — Campus Project Knowledge Base',
    description:
      'Preserve, discover, and collaborate on college projects.',
    images: ['/og-default.png'],
  },
  alternates: {
    canonical: APP_URL,
  },
  verification: {
    // Add Google / Bing verification tokens here when available
    // google: 'your-google-token',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* JSON-LD: Organization + WebSite — AEO/GEO foundation */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationSchema),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteSchema) }}
        />
      </head>
      <body className="min-h-screen bg-slate-950 text-white flex flex-col relative antialiased">
        {/* Abstract glowing orb backgrounds */}
        <div
          aria-hidden="true"
          className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-cyan-500/20 rounded-full blur-[120px] pointer-events-none z-0"
        />
        <div
          aria-hidden="true"
          className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/20 rounded-full blur-[120px] pointer-events-none z-0"
        />

        <Providers>
          <Navbar />
          <main className="container mx-auto px-4 py-8 flex-1 z-10 relative">
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
