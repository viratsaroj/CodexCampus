// ================================================================
// CodexCampus — Terms & Conditions (SSG)
// ================================================================
import type { Metadata } from 'next';
import Link from 'next/link';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';
const EFFECTIVE_DATE = 'December 8, 2025';

export const metadata: Metadata = {
  title: 'Terms & Conditions — CodexCampus',
  description:
    'Read the Terms and Conditions governing your use of CodexCampus, a campus project knowledge-base platform for students and faculty in India.',
  alternates: { canonical: `${APP_URL}/terms` },
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Terms & Conditions — CodexCampus',
    description: 'Terms governing your use of the CodexCampus platform.',
    url: `${APP_URL}/terms`,
    type: 'website',
  },
};

const sections = [
  {
    id: 'acceptance',
    title: '1. Acceptance of Terms',
    content: `By creating an account, accessing, or using CodexCampus (the "Platform"), you agree to be bound by these Terms & Conditions ("Terms"), our Privacy Policy, and any additional guidelines incorporated herein. If you do not agree, do not access or use the Platform. These Terms apply to all visitors, students, faculty members, and any other users.`,
  },
  {
    id: 'eligibility',
    title: '2. Eligibility',
    content: `The Platform is intended for use by enrolled students and faculty members of colleges or universities with a valid institutional email address (e.g., .edu, .edu.in, .ac.in domains). You must be at least 13 years of age to use the Platform. By using CodexCampus, you represent and warrant that all information you provide is accurate and that you meet the eligibility criteria.`,
  },
  {
    id: 'accounts',
    title: '3. User Accounts',
    content: `You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. You must immediately notify us at codexcampushq@gmail.com of any unauthorised use. We reserve the right to terminate or suspend your account at our sole discretion if we determine that you have violated these Terms. You may not create multiple accounts or share your account with others.`,
  },
  {
    id: 'content',
    title: '4. User-Generated Content',
    content: `You retain ownership of content you submit ("User Content"), including project descriptions, code, files, and other materials. By submitting User Content, you grant CodexCampus a non-exclusive, worldwide, royalty-free licence to use, store, display, reproduce, and distribute such content solely to operate and improve the Platform. You are solely responsible for your User Content. You must not upload content that is defamatory, obscene, infringing, unlawful, or that violates the rights of any third party. We may remove any User Content at our discretion without notice.`,
  },
  {
    id: 'ip',
    title: '5. Intellectual Property',
    content: `All Platform software, design, trademarks, service marks, logos, and other intellectual property belonging to CodexCampus are owned by or licensed to us and are protected under applicable law. You may not reproduce, distribute, modify, or create derivative works of any Platform content without our prior written consent. The user retains all rights to their submitted project content.`,
  },
  {
    id: 'prohibited',
    title: '6. Prohibited Conduct',
    content: `You agree not to: (a) use the Platform for any illegal purpose; (b) attempt to gain unauthorised access to any part of the Platform; (c) scrape, crawl, or use automated tools to extract data without our written permission; (d) impersonate any person or entity; (e) post spam, phishing links, or malicious code; (f) harass, bully, or threaten other users; (g) submit plagiarised or academically dishonest content; or (h) interfere with or disrupt the integrity or performance of the Platform.`,
  },
  {
    id: 'privacy',
    title: '7. Privacy & Data',
    content: `Your use of the Platform is subject to our Privacy Policy, which is incorporated into these Terms by reference. By using CodexCampus, you consent to our collection, processing, and use of your personal data as described in the Privacy Policy. We collect your name, institutional email, mobile number, college details, and project information to provide and improve our services.`,
  },
  {
    id: 'cookies',
    title: '8. Cookies',
    content: `CodexCampus uses essential cookies and local-storage tokens to maintain your session and authentication state. We do not use third-party advertising cookies. By continuing to use the Platform after accepting our cookie banner, you consent to our use of these essential cookies. You may decline non-essential cookies via the cookie consent banner.`,
  },
  {
    id: 'disclaimers',
    title: '9. Disclaimers',
    content: `The Platform is provided "as is" and "as available" without warranties of any kind, either express or implied. We do not warrant that the Platform will be uninterrupted, error-free, or free of viruses. We do not endorse any User Content and are not responsible for the accuracy or quality of content submitted by users. Any reliance on User Content is at your own risk.`,
  },
  {
    id: 'liability',
    title: '10. Limitation of Liability',
    content: `To the fullest extent permitted by applicable law, CodexCampus and its team shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising out of or in connection with your use of the Platform, even if we have been advised of the possibility of such damages. Our total liability for any claim shall not exceed ₹1,000 (Indian Rupees One Thousand).`,
  },
  {
    id: 'termination',
    title: '11. Termination',
    content: `We reserve the right to suspend or terminate your access to the Platform at any time, with or without notice, for conduct that we believe violates these Terms, is harmful to other users, the Platform, or third parties, or for any other reason in our sole discretion. You may delete your account at any time by contacting us at codexcampushq@gmail.com. Termination does not relieve you of obligations accrued prior to termination.`,
  },
  {
    id: 'governing-law',
    title: '12. Governing Law & Jurisdiction',
    content: `These Terms shall be governed by and construed in accordance with the laws of India. Any dispute arising under or in connection with these Terms shall be subject to the exclusive jurisdiction of the courts located in Prayagraj, Uttar Pradesh, India.`,
  },
  {
    id: 'changes',
    title: '13. Changes to These Terms',
    content: `We may update these Terms at any time. The revised Terms will be effective when posted with a new effective date. Your continued use of the Platform after any changes constitutes your acceptance of the revised Terms. We encourage you to review these Terms periodically.`,
  },
  {
    id: 'contact',
    title: '14. Contact Us',
    content: `If you have any questions about these Terms, please contact us at codexcampushq@gmail.com.`,
  },
];

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-10 py-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
        <Link href="/" className="hover:text-cyan-400 transition">Home</Link>
        <span className="mx-2" aria-hidden="true">/</span>
        <span className="text-gray-300">Terms &amp; Conditions</span>
      </nav>

      {/* Header */}
      <div>
        <h1 className="text-4xl font-extrabold text-white mb-3">
          Terms &amp; Conditions
        </h1>
        <p className="text-gray-400 text-sm">
          Effective date: <span className="text-gray-300">{EFFECTIVE_DATE}</span>
        </p>
        <p className="text-gray-400 text-sm mt-1">
          Please read these Terms carefully before using CodexCampus.
        </p>
      </div>

      {/* Quick TOC */}
      <nav
        aria-label="Table of contents"
        className="glass rounded-xl p-5 space-y-1"
      >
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
          Questions about these Terms?{' '}
          <a href="mailto:codexcampushq@gmail.com" className="text-cyan-400 hover:underline">
            Email us
          </a>
          {' '}— we reply to every message.
        </p>
        <div className="flex justify-center gap-4 text-sm">
          <Link href="/privacy-policy" className="text-cyan-400 hover:underline">
            Privacy Policy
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
