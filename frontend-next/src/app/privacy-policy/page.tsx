// ================================================================
// CodexCampus — Privacy Policy (SSG)
// ================================================================
import type { Metadata } from 'next';
import Link from 'next/link';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';
const EFFECTIVE_DATE = 'December 8, 2025';

export const metadata: Metadata = {
  title: 'Privacy Policy — CodexCampus',
  description:
    'CodexCampus Privacy Policy — how we collect, use, store, and protect your personal data on the campus project knowledge-base platform.',
  alternates: { canonical: `${APP_URL}/privacy-policy` },
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Privacy Policy — CodexCampus',
    description: 'How CodexCampus collects, uses, and protects your data.',
    url: `${APP_URL}/privacy-policy`,
    type: 'website',
  },
};

const sections = [
  {
    id: 'overview',
    title: '1. Overview',
    content: `CodexCampus ("we", "us", "our") operates the platform at codexcampus.vercel.app. This Privacy Policy explains what personal data we collect, how we use it, with whom we share it, and the choices you have. It applies to all users of the Platform — students, faculty, and visitors. By using CodexCampus, you consent to the practices described in this policy.`,
  },
  {
    id: 'data-collected',
    title: '2. Data We Collect',
    content: `Account & identity data: full name, institutional email address, mobile number, college/university name, branch, graduation year, and role (student or faculty). Profile data: profile photo (if uploaded), LinkedIn URL, faculty bio, qualifications, and specialisations. Project data: project titles, descriptions, tech stacks, documentation, files, demo links, and team members. Usage data: pages visited, features used, login timestamps, and IP address (collected via server logs for security and rate limiting). Cookies & local storage: session tokens stored in your browser to keep you signed in.`,
  },
  {
    id: 'how-we-use',
    title: '3. How We Use Your Data',
    content: `We use your data to: (a) provide and operate the Platform, including authentication and account management; (b) display your projects and profile to other authenticated users; (c) send OTP verification emails and transactional notifications; (d) allow faculty to evaluate and manage student projects; (e) prevent fraud, abuse, and unauthorised access; (f) improve the Platform through anonymised analytics; and (g) respond to support requests. We do not use your data for advertising or sell it to third parties.`,
  },
  {
    id: 'data-sharing',
    title: '4. Data Sharing',
    content: `We do not sell your personal data. We may share limited data with trusted service providers: Supabase (database and file storage, located in a data centre in the United States), Render (server hosting), and email delivery services — all bound by appropriate data processing agreements. We may disclose data if required by law, court order, or to protect the rights and safety of users. Your project content is visible to other authenticated users on the Platform by design.`,
  },
  {
    id: 'cookies',
    title: '5. Cookies & Local Storage',
    content: `We use the following: (a) Authentication cookies / localStorage tokens — strictly necessary to maintain your login session. These are set when you log in and cleared when you log out or they expire. (b) Preference tokens — to remember your cookie consent choice. We do not use Google Analytics, advertising cookies, or any third-party tracking scripts. You can decline non-essential cookies via the banner displayed on your first visit. Declining does not affect your ability to use the Platform.`,
  },
  {
    id: 'retention',
    title: '6. Data Retention',
    content: `We retain your personal data for as long as your account is active or as needed to provide services. If you request account deletion, we will remove your personally identifiable information within 30 days, subject to any legal obligations to retain data. Project content that has been shared publicly on the Platform may be retained in anonymised form for the Platform's integrity. OTP records are automatically purged every 30 minutes; expired session tokens are removed periodically.`,
  },
  {
    id: 'security',
    title: '7. Security',
    content: `We implement reasonable technical and organisational measures to protect your data, including password hashing (bcrypt), JWT-based authentication, HTTPS encryption for all data in transit, row-level access controls, and rate limiting to prevent brute-force attacks. However, no system is completely secure and we cannot guarantee absolute security. You are responsible for keeping your password confidential.`,
  },
  {
    id: 'rights',
    title: '8. Your Rights',
    content: `Depending on your jurisdiction, you may have the right to: access the personal data we hold about you; correct inaccurate data; request deletion of your account and associated data; object to or restrict certain processing; and withdraw consent where processing is based on consent. To exercise any of these rights, email us at codexcampushq@gmail.com with the subject line "Data Request". We will respond within 30 days.`,
  },
  {
    id: 'children',
    title: '9. Children\'s Privacy',
    content: `CodexCampus is not directed at children under the age of 13. We do not knowingly collect personal data from children under 13. If we become aware that a child under 13 has provided us with personal data, we will delete it promptly. If you believe a child has registered, please contact us at codexcampushq@gmail.com.`,
  },
  {
    id: 'third-party',
    title: '10. Third-Party Links',
    content: `The Platform may contain links to external websites (GitHub, LinkedIn, etc.). We are not responsible for the privacy practices of those websites. We encourage you to review the privacy policies of any third-party sites you visit.`,
  },
  {
    id: 'changes',
    title: '11. Changes to This Policy',
    content: `We may update this Privacy Policy from time to time. The revised policy will be posted with a new effective date. Your continued use of the Platform after changes constitutes your acceptance of the updated policy. We encourage you to review this policy periodically.`,
  },
  {
    id: 'contact',
    title: '12. Contact Us',
    content: `For privacy-related questions, data requests, or concerns, please contact us at codexcampushq@gmail.com. We are committed to resolving any privacy concerns promptly.`,
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-10 py-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
        <Link href="/" className="hover:text-cyan-400 transition">Home</Link>
        <span className="mx-2" aria-hidden="true">/</span>
        <span className="text-gray-300">Privacy Policy</span>
      </nav>

      {/* Header */}
      <div>
        <h1 className="text-4xl font-extrabold text-white mb-3">Privacy Policy</h1>
        <p className="text-gray-400 text-sm">
          Effective date: <span className="text-gray-300">{EFFECTIVE_DATE}</span>
        </p>
        <p className="text-gray-400 text-sm mt-1">
          We take your privacy seriously. This policy explains how CodexCampus handles your data.
        </p>
      </div>

      {/* Quick TOC */}
      <nav aria-label="Table of contents" className="glass rounded-xl p-5 space-y-1">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Table of Contents
        </p>
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="block text-sm text-cyan-400/80 hover:text-cyan-400 transition py-0.5"
          >
            {s.title}
          </a>
        ))}
      </nav>

      {/* Sections */}
      <div className="space-y-8">
        {sections.map((s) => (
          <section key={s.id} id={s.id} className="glass rounded-xl p-6 space-y-3 scroll-mt-20">
            <h2 className="text-lg font-bold text-white">{s.title}</h2>
            <p className="text-gray-300 text-sm leading-relaxed">{s.content}</p>
          </section>
        ))}
      </div>

      {/* Footer note */}
      <div className="glass rounded-xl p-5 text-center space-y-2">
        <p className="text-gray-400 text-sm">
          Questions about your privacy?{' '}
          <a href="mailto:codexcampushq@gmail.com" className="text-cyan-400 hover:underline">
            Email us
          </a>
          {' '}— we reply to every message.
        </p>
        <div className="flex justify-center gap-4 text-sm">
          <Link href="/terms" className="text-cyan-400 hover:underline">
            Terms &amp; Conditions
          </Link>
          <span className="text-gray-600">·</span>
          <Link href="/faq" className="text-gray-400 hover:text-white transition">
            FAQ
          </Link>
        </div>
      </div>
    </div>
  );
}
