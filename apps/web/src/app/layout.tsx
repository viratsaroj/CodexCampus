import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import '@/styles/globals.css'
import Footer from '@/components/layouts/Footer'

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-mono',
})

export const metadata: Metadata = {
  title: {
    default: 'CodexCampus — Proof You Built It',
    template: '%s | CodexCampus',
  },
  description:
    'Verified developer portfolios with AI comprehension logs. Prove you understand the code you ship.',
  metadataBase: new URL('https://codexcampus.com'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://codexcampus.com',
    siteName: 'CodexCampus',
    title: 'CodexCampus — Proof You Built It',
    description:
      'Verified developer portfolios with AI comprehension logs. Prove you understand the code you ship.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CodexCampus — Proof You Built It',
    description:
      'Verified developer portfolios with AI comprehension logs. Prove you understand the code you ship.',
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body>
        {children}
        <Footer />
      </body>
    </html>
  )
}
