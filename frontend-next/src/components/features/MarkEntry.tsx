'use client';
// ================================================================
// MarkEntry — Per-project mark assignment form (faculty only)
// Calls POST /api/projects/:id/marks
// ================================================================
import { useState } from 'react';
import { CheckCircle, Save } from 'lucide-react';
import { api } from '@/lib/api';

interface Props {
  projectId: number;
  projectTitle: string;
  maxMarks?: number;
  onSave: () => void;
}

export function MarkEntry({ projectId, projectTitle, maxMarks: initialMax, onSave }: Props) {
  const [maxMarksVal, setMaxMarksVal] = useState(initialMax ?? 100);
  const [marks, setMarks] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const marksNum = parseFloat(marks);
    if (isNaN(marksNum) || marksNum < 0) {
      setError('Please enter a valid non-negative number for marks.');
      return;
    }
    if (marksNum > maxMarksVal) {
      setError(`Marks cannot exceed max marks (${maxMarksVal}).`);
      return;
    }
    setSaving(true);
    try {
      await api.post(`/api/projects/${projectId}/marks`, {
        marks: marksNum,
        max_marks: maxMarksVal,
        remarks: remarks || null,
      });
      setSaved(true);
      setTimeout(() => {
        onSave();
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save marks.');
    } finally {
      setSaving(false);
    }
  };

  if (saved) {
    return (
      <div className="flex items-center gap-2 text-emerald-400 text-sm py-2">
        <CheckCircle size={16} aria-hidden="true" />
        Marks saved ✓
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bg-slate-800/50 rounded-lg p-4 space-y-3 mt-2">
      <p className="text-sm font-medium text-white truncate">{projectTitle}</p>

      <div className="flex gap-3 flex-wrap">
        <div className="flex-1 min-w-[100px]">
          <label className="block text-xs text-gray-500 mb-1">Max Marks</label>
          <input
            type="number"
            min={1}
            value={maxMarksVal}
            onChange={(e) => setMaxMarksVal(Number(e.target.value))}
            className="w-full bg-slate-700/60 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
        <div className="flex-1 min-w-[100px]">
          <label className="block text-xs text-gray-500 mb-1">
            Marks <span className="text-gray-600">(≤ {maxMarksVal})</span>
          </label>
          <input
            type="number"
            min={0}
            max={maxMarksVal}
            step="any"
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
            required
            placeholder="e.g. 82"
            className="w-full bg-slate-700/60 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs text-gray-500 mb-1">Remarks <span className="text-gray-600">(optional)</span></label>
        <textarea
          rows={2}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Good project, excellent implementation…"
          className="w-full bg-slate-700/60 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 resize-none"
        />
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
      >
        <Save size={14} aria-hidden="true" />
        {saving ? 'Saving…' : 'Save Marks'}
      </button>
    </form>
  );
}
