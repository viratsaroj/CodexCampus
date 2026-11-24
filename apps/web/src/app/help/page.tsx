import type { Metadata } from 'next'
import Link from 'next/link'
import { Mail, FileText, Shield, BookOpen } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Help & Support',
  description: 'Get help with CodexCampus — documentation, verification guides, and contact support.',
  robots: { index: false, follow: false },
}

const HELP_ITEMS = [
  {
    icon: BookOpen,
    title: 'What "Verified" Means',
    description: 'Understand the five verification levels and how to earn each badge.',
    href: '/verify',
    external: false,
  },
  {
    icon: FileText,
    title: 'Terms of Service',
    description: 'Review your rights and responsibilities when using CodexCampus.',
    href: '/legal/terms',
    external: false,
  },
  {
    icon: Shield,
    title: 'Privacy Policy',
    description: 'Learn how we collect, use, and protect your personal data.',
    href: '/legal/privacy',
    external: false,
  },
  {
    icon: Mail,
    title: 'Contact Support',
    description: 'Email the team directly for account issues, billing questions, or bug reports.',
    href: 'mailto:team@codexcampus.com',
    external: true,
  },
]

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">Help & Support</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Find answers, read the docs, or reach out to the team.
        </p>
      </div>

      <div className="space-y-3">
        {HELP_ITEMS.map((item) => {
          const Icon = item.icon
          const isExternal = item.external

          return (
            <Link
              key={item.href}
              href={item.href}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className="flex items-start gap-4 rounded-xl border border-border-default bg-surface-base p-5 transition-colors hover:bg-surface-subtle"
            >
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50">
                <Icon className="h-4 w-4 text-brand-600" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-text-primary">{item.title}</p>
                <p className="mt-0.5 text-xs text-text-secondary">{item.description}</p>
              </div>
            </Link>
          )
        })}
      </div>

      <div className="mt-10 rounded-xl border border-border-default bg-surface-subtle p-6">
        <p className="text-sm font-semibold text-text-primary">Still need help?</p>
        <p className="mt-1 text-sm text-text-secondary">
          Email us at{' '}
          <a
            href="mailto:team@codexcampus.com"
            className="text-brand-600 underline underline-offset-2 hover:text-brand-700"
          >
            team@codexcampus.com
          </a>{' '}
          and we&apos;ll get back to you within 24 hours.
        </p>
      </div>
    </div>
  )
}
