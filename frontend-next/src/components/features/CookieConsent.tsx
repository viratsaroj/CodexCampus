'use client';
// ================================================================
// CodexCampus — Cookie Consent Banner
// GDPR/IT-Act 2000 compliant — persistent localStorage flag
// ================================================================
import { useEffect, useState } from 'react';
import Link from 'next/link';

const CONSENT_KEY = 'cc_cookie_consent';

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Show only if user has not already accepted/declined
    const stored = localStorage.getItem(CONSENT_KEY);
    if (!stored) setVisible(true);
  }, []);

  const handleAccept = () => {
    localStorage.setItem(CONSENT_KEY, 'accepted');
    setVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem(CONSENT_KEY, 'declined');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Cookie consent"
      className="fixed bottom-0 left-0 right-0 z-[9999] p-4 sm:p-5"
    >
      <div
        className="max-w-3xl mx-auto rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          boxShadow: '0 -4px 32px rgba(0,0,0,0.5)',
        }}
      >
        {/* Text */}
        <div className="flex-1 text-sm text-gray-300 leading-relaxed">
          <span className="font-semibold text-white">We use cookies</span> to keep you signed in
          and improve your experience. By using CodexCampus, you agree to our{' '}
          <Link href="/privacy-policy" className="text-cyan-400 hover:underline font-medium">
            Privacy Policy
          </Link>{' '}
          and{' '}
          <Link href="/terms" className="text-cyan-400 hover:underline font-medium">
            Terms &amp; Conditions
          </Link>
          .
        </div>

        {/* Actions */}
        <div className="flex gap-3 flex-shrink-0">
          <button
            onClick={handleDecline}
            className="px-4 py-2 rounded-lg text-sm font-medium text-gray-400 hover:text-white transition"
            style={{ border: '1px solid var(--border)' }}
          >
            Decline
          </button>
          <button
            onClick={handleAccept}
            className="px-5 py-2 rounded-lg text-sm font-semibold bg-cyan-500 hover:bg-cyan-600 text-white transition"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
