// ================================================================
// CodexCampus — Root Layout (Server Component)
// SEO: global metadata, OG defaults, structured data, fonts
// ================================================================
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from './providers';
import { Navbar } from '@/components/layouts/Navbar';
import { Footer } from '@/components/layouts/Footer';
import { CookieConsent } from '@/components/features/CookieConsent';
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
      <body className="min-h-screen text-white flex flex-col antialiased" style={{ background: 'var(--background)' }}>
        {/* Skip-to-content link — visible only on keyboard focus (WCAG 2.4.1) */}
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <Providers>
          <Navbar />
          <main id="main-content" className="container mx-auto px-4 sm:px-6 py-8 flex-1">
            {children}
          </main>
          <Footer />
          <CookieConsent />
        </Providers>
      </body>
    </html>
  );
}
