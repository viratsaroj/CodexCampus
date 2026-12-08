// ================================================================
// CodexCampus — FAQ Page (SSG)
// FAQPage JSON-LD schema for AEO/GEO — directly extracted by
// ChatGPT, Perplexity, Gemini as "People Also Ask" answers
// ================================================================
import type { Metadata } from 'next';
import Link from 'next/link';
import { faqPageSchema, breadcrumbSchema } from '@/lib/schemas';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions — CodexCampus',
  description:
    'Answers to the most common questions about CodexCampus: how it works, who can join, how to add projects, filters, faculty access, and more.',
  alternates: { canonical: `${APP_URL}/faq` },
  openGraph: {
    title: 'FAQ — CodexCampus',
    description: 'Everything you need to know about CodexCampus.',
    url: `${APP_URL}/faq`,
    type: 'website',
  },
};

type FaqItem = { question: string; answer: string };

// Extract Q&As from the schema so they render on-page too
const faqs: FaqItem[] = (faqPageSchema.mainEntity as Array<{
  name: string;
  acceptedAnswer: { text: string };
}>).map((e) => ({ question: e.name, answer: e.acceptedAnswer.text }));

export default function FaqPage() {
  return (
    <>
      {/* FAQPage JSON-LD — highest-value AEO signal */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqPageSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema([
              { name: 'Home', url: APP_URL },
              { name: 'FAQ', url: `${APP_URL}/faq` },
            ])
          ),
        }}
      />

      <div className="max-w-3xl mx-auto space-y-10 py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
          <Link href="/" className="hover:text-cyan-400 transition">Home</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <span className="text-gray-300">FAQ</span>
        </nav>

        {/* Header */}
        <div>
          <h1 className="text-4xl font-extrabold mb-3 text-white">
            Frequently Asked Questions
          </h1>
          <p className="text-gray-400 text-lg">
            Everything you need to know about CodexCampus. Can&apos;t find an answer?{' '}
            <a href="mailto:codexcampushq@gmail.com" className="text-cyan-400 hover:underline">
              Email us
            </a>
            .
          </p>
        </div>

        {/* FAQ items */}
        <div className="space-y-4" itemScope itemType="https://schema.org/FAQPage">
          {faqs.map((faq, i) => (
            <div
              key={i}
              className="glass rounded-xl p-6 space-y-2"
              itemScope
              itemProp="mainEntity"
              itemType="https://schema.org/Question"
            >
              <h2
                className="text-lg font-semibold text-cyan-400"
                itemProp="name"
              >
                {faq.question}
              </h2>
              <div
                className="text-gray-300 text-sm leading-relaxed"
                itemScope
                itemProp="acceptedAnswer"
                itemType="https://schema.org/Answer"
              >
                <p itemProp="text">{faq.answer}</p>
              </div>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="glass rounded-2xl p-8 text-center space-y-4">
          <h2 className="text-xl font-bold text-white">Still have questions?</h2>
          <p className="text-gray-400 text-sm">
            We&apos;re a small team and we reply to every message.
          </p>
          <a
            href="mailto:codexcampushq@gmail.com"
            className="inline-block bg-gradient-to-r from-cyan-500 to-blue-500 text-white px-8 py-3 rounded-lg font-semibold hover:opacity-90 transition"
          >
            Get in Touch
          </a>
        </div>
      </div>
    </>
  );
}
