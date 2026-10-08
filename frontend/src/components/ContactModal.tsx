import { useState, useEffect } from 'react';
import { X, Send, Mail } from 'lucide-react';
import BASE_URL from '../utils/api';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ContactModal = ({ isOpen, onClose }: ContactModalProps) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Lock background scroll and scroll to top while modal is open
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
      const data = await res.json() as { error?: string };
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

  const inputClass = "w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="glass bg-slate-900/90 w-full max-w-md rounded-2xl p-8 relative mx-4" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white transition">
          <X size={20} />
        </button>

        {sent ? (
          <div className="text-center py-10 space-y-4">
            <div className="text-5xl">✅</div>
            <h2 className="text-2xl font-bold text-cyan-400">Message Sent!</h2>
            <p className="text-gray-400">We'll get back to you soon.</p>
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-bold mb-1">Let's Build Something Together</h2>
            <p className="text-gray-400 text-sm mb-6">Got an idea, a question, or just want to say hi? We'd love to hear from you.</p>

            {error && (
              <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4">{error}</p>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <input type="text" placeholder="Your Name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} required />
              <input type="email" placeholder="Your Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
              <textarea rows={4} placeholder="What's on your mind?" value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} required />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 font-semibold hover:opacity-90 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send size={16} /> {loading ? 'Sending...' : 'Send Message'}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-slate-800/50 text-center">
              <p className="text-gray-500 text-xs mb-2">Or reach us directly at</p>
              <a href="mailto:codexcampushq@gmail.com" className="inline-flex items-center gap-2 text-cyan-400 hover:text-cyan-300 transition text-sm font-medium">
                <Mail size={14} /> codexcampushq@gmail.com
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ContactModal;
