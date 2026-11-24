import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'CodexCampus Terms of Service — your rights and responsibilities when using the platform.',
}

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="mb-10">
        <h1 className="mb-2 text-3xl font-bold text-text-primary">Terms of Service</h1>
        <p className="text-sm text-text-muted">Last updated: November 2025</p>
      </div>

      <div className="prose-custom space-y-8 text-sm leading-relaxed text-text-secondary">
        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">1. Acceptance of Terms</h2>
          <p>
            By creating an account or using CodexCampus (the &ldquo;Service&rdquo;), you agree to these Terms of
            Service. If you do not agree, do not use the Service. These terms apply to all visitors,
            users, and others who access or use the Service.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">2. Description of Service</h2>
          <p>
            CodexCampus is a developer portfolio platform that allows users to create verified profiles,
            submit comprehension logs, link GitHub repositories, and earn verification badges. The Service
            is provided as-is during early access and features may change without notice.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">3. Your Account</h2>
          <p>
            You are responsible for maintaining the confidentiality of your account credentials and for
            all activity that occurs under your account. You must provide accurate information when
            creating your account. You may not use another person&apos;s account without permission.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">4. User Content</h2>
          <p>
            You retain ownership of content you submit to the Service (logs, descriptions, links). By
            submitting content, you grant CodexCampus a non-exclusive, worldwide, royalty-free licence to
            display and distribute that content as part of operating the Service. You are solely
            responsible for the accuracy and legality of content you submit.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">5. Prohibited Uses</h2>
          <p>You may not use the Service to:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Misrepresent your identity or credentials</li>
            <li>Submit false or fabricated verification data</li>
            <li>Reverse-engineer or attempt to gain unauthorised access to the platform</li>
            <li>Violate any applicable laws or regulations</li>
            <li>Harass, abuse, or harm other users</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">6. Termination</h2>
          <p>
            We may suspend or terminate your account at our discretion if you violate these Terms or for
            any other reason. You may delete your account at any time from Settings. Upon deletion,
            your data will be permanently removed within 48 hours.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">7. Disclaimers</h2>
          <p>
            The Service is provided &ldquo;as is&rdquo; without warranties of any kind, express or implied.
            CodexCampus does not guarantee that badges or verification will be accepted or recognised by
            any employer, recruiter, or third party.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">8. Limitation of Liability</h2>
          <p>
            To the fullest extent permitted by law, CodexCampus shall not be liable for any indirect,
            incidental, special, or consequential damages arising from your use of the Service.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">9. Changes to Terms</h2>
          <p>
            We may update these Terms from time to time. Continued use of the Service after changes are
            posted constitutes acceptance of the new Terms. We will update the &ldquo;Last updated&rdquo; date above.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-base font-semibold text-text-primary">10. Contact</h2>
          <p>
            For questions about these Terms, contact us at{' '}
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
        <Link href="/legal/privacy" className="text-brand-600 underline underline-offset-2 hover:text-brand-700">
          Privacy Policy
        </Link>
        <Link href="/" className="text-text-muted hover:text-text-secondary">
          ← Back to home
        </Link>
      </div>
    </main>
  )
}
