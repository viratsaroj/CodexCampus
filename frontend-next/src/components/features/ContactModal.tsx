'use client';
// ================================================================
// CodexCampus — ContactModal
// ================================================================
import { useState, useEffect } from 'react';
import { X, Send, Mail } from 'lucide-react';
import { BASE_URL } from '@/lib/api';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ContactModal({ isOpen, onClose }: ContactModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const scrollY = window.scrollY;
    window.scrollTo(0, 0);
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      window.scrollTo(0, scrollY);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${BASE_URL}/api/auth/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: message.trim(), type: 'contact' }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to send message');
      setSent(true);
      setTimeout(() => {
        setSent(false);
        setName(''); setEmail(''); setMessage('');
        onClose();
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-title"
    >
      <div className="glass bg-slate-900/90 w-full max-w-md rounded-2xl p-8 relative mx-4" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close contact modal" className="absolute top-4 right-4 text-gray-400 hover:text-white transition">
          <X size={20} aria-hidden="true" />
        </button>

        {sent ? (
          <div className="text-center py-10 space-y-4">
            <div className="text-5xl" aria-hidden="true">✅</div>
            <h2 className="text-2xl font-bold text-cyan-400">Message Sent!</h2>
            <p className="text-gray-400">We&apos;ll get back to you soon.</p>
          </div>
        ) : (
          <>
            <h2 id="contact-title" className="text-2xl font-bold mb-1">Let&apos;s Build Something Together</h2>
            <p className="text-gray-400 text-sm mb-6">Got an idea, a question, or just want to say hi? We&apos;d love to hear from you.</p>

            {error && (
              <p role="alert" className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4">{error}</p>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="contact-name" className="sr-only">Your Name</label>
                <input id="contact-name" type="text" placeholder="Your Name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} required />
              </div>
              <div>
                <label htmlFor="contact-email" className="sr-only">Your Email</label>
                <input id="contact-email" type="email" placeholder="Your Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
              </div>
              <div>
                <label htmlFor="contact-message" className="sr-only">Message</label>
                <textarea id="contact-message" rows={4} placeholder="What&apos;s on your mind?" value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} required />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold hover:opacity-90 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send size={16} aria-hidden="true" /> {loading ? 'Sending...' : 'Send Message'}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-slate-800/50 text-center">
              <p className="text-gray-500 text-xs mb-2">Or reach us directly at</p>
              <a href="mailto:codexcampushq@gmail.com" className="inline-flex items-center gap-2 text-cyan-400 hover:text-cyan-300 transition text-sm font-medium">
                <Mail size={14} aria-hidden="true" /> codexcampushq@gmail.com
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
