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
      <footer className="border-t border-slate-800/50 py-8 mt-6">
        <div className="container mx-auto px-4 flex flex-col items-center text-center gap-4">
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Follow Us On</h3>
          <div className="flex space-x-6" aria-label="Social media links">
            <a href="https://github.com/codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="text-gray-400 hover:text-white hover:scale-125 transition-all duration-300">
              <FaGithub size={22} aria-hidden="true" />
            </a>
            <a href="https://linkedin.com/company/codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="text-gray-400 hover:text-cyan-400 hover:scale-125 transition-all duration-300">
              <FaLinkedin size={22} aria-hidden="true" />
            </a>
            <a href="https://x.com/codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" className="text-gray-400 hover:text-white hover:scale-125 transition-all duration-300">
              <FaXTwitter size={22} aria-hidden="true" />
            </a>
            <a href="https://instagram.com/codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="text-gray-400 hover:text-pink-400 hover:scale-125 transition-all duration-300">
              <FaInstagram size={22} aria-hidden="true" />
            </a>
            <a href="https://threads.net/@codexcampushq" target="_blank" rel="noopener noreferrer" aria-label="Threads" className="text-gray-400 hover:text-white hover:scale-125 transition-all duration-300">
              <FaThreads size={22} aria-hidden="true" />
            </a>
          </div>

          <nav aria-label="Footer navigation" className="flex items-center gap-3 text-xs text-gray-500">
            <a href="https://blog.codexcampus.com" target="_blank" rel="noopener noreferrer" className="hover:text-cyan-400 transition font-medium">Blog</a>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => setShowContact(true)} className="hover:text-cyan-400 transition font-medium">Contact Us</button>
            <span aria-hidden="true">·</span>
            <a href="/about" className="hover:text-cyan-400 transition font-medium">About</a>
            <span aria-hidden="true">·</span>
            <a href="/faq" className="hover:text-cyan-400 transition font-medium">FAQ</a>
            <span aria-hidden="true">·</span>
            <a href="mailto:codexcampushq@gmail.com" className="inline-flex items-center gap-1 hover:text-cyan-400 transition">
              <Mail size={11} aria-hidden="true" /> codexcampushq@gmail.com
            </a>
          </nav>
        </div>

        <div className="text-center text-gray-500 text-xs mt-6 pt-4 border-t border-slate-800/30">
          &copy; {year} CodexCampus. All rights reserved.
        </div>
      </footer>

      <ContactModal isOpen={showContact} onClose={() => setShowContact(false)} />
    </>
  );
}
