import { useState, useEffect } from 'react';
import { X, Bug, Send } from 'lucide-react';
import BASE_URL from '../utils/api';

const CATEGORIES = ['Bug', 'UI Issue', 'Suggestion', 'Other'] as const;

interface BugReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const BugReportModal = ({ isOpen, onClose }: BugReportModalProps) => {
  const [category, setCategory] = useState<string>('Bug');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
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
        body: JSON.stringify({
          name: 'Bug Reporter',
          email: email.trim(),
          message: description.trim(),
          type: 'bug',
          category,
        }),
      });
      const data = await res.json() as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to submit report');
      setSent(true);
      setTimeout(() => {
        setSent(false);
        setCategory('Bug'); setDescription(''); setEmail('');
        onClose();
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = "w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500/60 transition text-sm";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4" onClick={onClose}>
      <div className="glass bg-slate-900/95 w-full max-w-md rounded-2xl p-8 relative" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white transition">
          <X size={20} />
        </button>

        {sent ? (
          <div className="text-center py-10 space-y-4">
            <div className="text-5xl">✅</div>
            <h2 className="text-2xl font-bold text-red-400">Report Submitted!</h2>
            <p className="text-gray-400">Thanks — we'll look into it.</p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 mb-1">
              <Bug size={20} className="text-red-400" />
              <h2 className="text-xl font-bold">Report a Bug / Issue</h2>
            </div>
            <p className="text-gray-400 text-sm mb-6">Something broken or not looking right? Let us know.</p>

            {error && (
              <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4">{error}</p>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:ring-2 focus:ring-red-500/60 transition text-sm"
                >
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs text-gray-400 mb-1 block">Description <span className="text-red-400">*</span></label>
                <textarea
                  rows={4}
                  placeholder="Describe the issue — what happened, what you expected, steps to reproduce..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="text-xs text-gray-400 mb-1 block">Your Email <span className="text-gray-600">(optional — for follow-up)</span></label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 font-semibold hover:opacity-90 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send size={15} /> {loading ? 'Submitting...' : 'Submit Report'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default BugReportModal;
