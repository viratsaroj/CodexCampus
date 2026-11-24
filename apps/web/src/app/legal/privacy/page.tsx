import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'CodexCampus Privacy Policy — how we collect, use, and protect your data.',
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="mb-10">
        <h1 className="mb-2 text-3xl font-bold text-text-primary">Privacy Policy</h1>
        <p className="text-sm text-text-muted">Last updated: November 2025</p>
      </div>

      <div className="space-y-8 text-sm leading-relaxed text-text-secondary">
        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">1. Who We Are</h2>
          <p>
            CodexCampus (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) operates the developer portfolio
            platform at codexcampus.com. For questions about this policy, contact us at{' '}
            <a
              href="mailto:team@codexcampus.com"
              className="text-brand-600 underline underline-offset-2 hover:text-brand-700"
            >
              team@codexcampus.com
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">2. What We Collect</h2>
          <p>We collect the following information when you use the Service:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong className="text-text-primary">Account data</strong> — email address, display name,
              and profile handle provided at sign-up or via OAuth (GitHub, Google).
            </li>
            <li>
              <strong className="text-text-primary">Profile content</strong> — comprehension logs, project
              links, bio, and other information you choose to publish.
            </li>
            <li>
              <strong className="text-text-primary">GitHub data</strong> — repository metadata and commit
              statistics fetched via the GitHub API when you connect a repository. We only read public
              repositories or repositories you explicitly authorise.
            </li>
            <li>
              <strong className="text-text-primary">Usage data</strong> — standard server logs including
              IP address, browser type, and pages visited, retained for up to 90 days.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">3. How We Use Your Data</h2>
          <p>We use your data to:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Operate and maintain your account and profile</li>
            <li>Issue and display verification badges</li>
            <li>Send transactional emails (magic-link sign-in, account notifications)</li>
            <li>Detect and prevent fraud or abuse</li>
            <li>Improve the Service through aggregate, anonymised analytics</li>
          </ul>
          <p className="mt-3">
            We do not sell your personal data to third parties, and we do not use your data for
            advertising purposes.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">4. Data Sharing</h2>
          <p>
            We share data only with the sub-processors necessary to operate the Service:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong className="text-text-primary">Supabase</strong> — database and authentication
              (EU-based hosting available)
            </li>
            <li>
              <strong className="text-text-primary">Resend</strong> — transactional email delivery
            </li>
            <li>
              <strong className="text-text-primary">Vercel</strong> — hosting and edge functions
            </li>
          </ul>
          <p className="mt-3">
            Each sub-processor is contractually bound to process data only as instructed and to
            maintain appropriate security measures.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">5. Public Profile Data</h2>
          <p>
            By default, your profile and verification badges are public and may be indexed by search
            engines. You can make your profile private at any time from{' '}
            <Link href="/settings/privacy" className="text-brand-600 underline underline-offset-2 hover:text-brand-700">
              Settings → Privacy
            </Link>
            . Recruiter-mode visibility is controlled separately.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">6. Data Retention</h2>
          <p>
            We retain your data for as long as your account is active. If you delete your account,
            your personal data is permanently removed within 48 hours. Anonymised aggregate data
            may be retained indefinitely.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">7. Your Rights</h2>
          <p>You have the right to:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Access a copy of your personal data (available via Settings → Export)</li>
            <li>Correct inaccurate data via your profile settings</li>
            <li>Delete your account and all associated data</li>
            <li>Object to or restrict certain processing</li>
          </ul>
          <p className="mt-3">
            To exercise any of these rights, email{' '}
            <a
              href="mailto:team@codexcampus.com"
              className="text-brand-600 underline underline-offset-2 hover:text-brand-700"
            >
              team@codexcampus.com
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">8. Cookies</h2>
          <p>
            We use only strictly necessary cookies — a session cookie set by Supabase Auth to keep
            you signed in. We do not use tracking or advertising cookies.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">9. Changes to This Policy</h2>
          <p>
            We may update this Privacy Policy from time to time. We will update the &ldquo;Last updated&rdquo;
            date at the top of this page and, for material changes, notify you by email.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">10. Contact</h2>
          <p>
            For any privacy-related questions or requests, contact{' '}
            <a
              href="mailto:team@codexcampus.com"
              className="text-brand-600 underline underline-offset-2 hover:text-brand-700"
            >
              team@codexcampus.com
            </a>
            .
          </p>
        </section>
      </div>

      <div className="mt-12 flex gap-4 border-t border-border-default pt-8 text-sm">
        <Link href="/legal/terms" className="text-brand-600 underline underline-offset-2 hover:text-brand-700">
          Terms of Service
        </Link>
        <Link href="/" className="text-text-muted hover:text-text-secondary">
          ← Back to home
        </Link>
      </div>
    </main>
  )
}
