'use client';
// ================================================================
// CodexCampus — Footer
// ================================================================
import { useState } from 'react';
import { FaGithub, FaLinkedin, FaXTwitter, FaInstagram, FaThreads } from 'react-icons/fa6';
import { Mail } from 'lucide-react';
import { ContactModal } from '@/components/features/ContactModal';

export function Footer() {
  const [showContact, setShowContact] = useState(false);
  const year = new Date().getFullYear();

  return (
    <>
      <footer className="mt-8 py-8" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="container mx-auto px-4 sm:px-6 flex flex-col items-center text-center gap-4">
          <div className="flex gap-5" aria-label="Social media links">
            <a href="https://github.com/codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="text-gray-500 hover:text-white transition-colors">
              <FaGithub size={18} aria-hidden="true" />
            </a>
            <a href="https://linkedin.com/company/codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="text-gray-500 hover:text-white transition-colors">
              <FaLinkedin size={18} aria-hidden="true" />
            </a>
            <a href="https://x.com/codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" className="text-gray-500 hover:text-white transition-colors">
              <FaXTwitter size={18} aria-hidden="true" />
            </a>
            <a href="https://instagram.com/codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="text-gray-500 hover:text-white transition-colors">
              <FaInstagram size={18} aria-hidden="true" />
            </a>
            <a href="https://threads.net/@codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="Threads" className="text-gray-500 hover:text-white transition-colors">
              <FaThreads size={18} aria-hidden="true" />
            </a>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-3 text-xs text-gray-500">
            <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors font-medium">Blog</a>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => setShowContact(true)} className="hover:text-white transition-colors font-medium">Contact Us</button>
            <span aria-hidden="true">·</span>
            <a href="/about" className="hover:text-white transition-colors font-medium">About</a>
            <span aria-hidden="true">·</span>
            <a href="/faq" className="hover:text-white transition-colors font-medium">FAQ</a>
            <span aria-hidden="true">·</span>
            <a href="/terms" className="hover:text-white transition-colors font-medium">Terms</a>
            <span aria-hidden="true">·</span>
            <a href="/privacy-policy" className="hover:text-white transition-colors font-medium">Privacy</a>
            <span aria-hidden="true">·</span>
            <a href="mailto:codexcampushq@gmail.com" className="inline-flex items-center gap-1 hover:text-white transition-colors">
              <Mail size={11} aria-hidden="true" /> codexcampushq@gmail.com
            </a>
          </nav>
        </div>

        <div className="text-center text-xs mt-6 pt-4" style={{ color: 'var(--muted)', borderTop: '1px solid var(--border)' }}>
          &copy; {year} CodexCampus. All rights reserved.
        </div>
      </footer>

      <ContactModal isOpen={showContact} onClose={() => setShowContact(false)} />
    </>
  );
}
