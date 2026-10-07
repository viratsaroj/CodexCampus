// ─── RubricEditor ─────────────────────────────────────────────────────────────
// Full rubric setup wizard used during group creation (Step 2).
// Props:
//   criteria   — current criteria array (starts as a deep clone of the default)
//   onChange   — called whenever criteria change (parent holds the state)
//   onConfirm  — called when faculty clicks "Confirm Marking Scheme"
//   onBack     — back to step 1
import { useState } from 'react';
import { PlusCircle, X, ChevronDown, ChevronUp, AlertCircle, RotateCcw, Info } from 'lucide-react';
import {
  RubricCriterion, RubricBand, DEFAULT_RUBRIC_CRITERIA,
} from '../utils/rubricStorage';

interface RubricEditorProps {
  criteria: RubricCriterion[];
  onChange: (c: RubricCriterion[]) => void;
  onConfirm: () => void;
  onBack: () => void;
  creating?: boolean;
}

// Auto-generate 4 bands from a maxMarks value
function autoBands(max: number): RubricBand[] {
  const q = max / 4;
  return [
    { label: 'Poor',      minScore: 1,             maxScore: Math.floor(q),     description: '' },
    { label: 'Fair',      minScore: Math.floor(q) + 1, maxScore: Math.floor(q * 2), description: '' },
    { label: 'Very Good', minScore: Math.floor(q * 2) + 1, maxScore: Math.floor(q * 3), description: '' },
    { label: 'Excellent', minScore: Math.floor(q * 3) + 1, maxScore: max,         description: '' },
  ];
}

const BAND_COLORS = [
  'border-red-500/40 bg-red-500/8 text-red-300',
  'border-yellow-500/40 bg-yellow-500/8 text-yellow-300',
  'border-blue-500/40 bg-blue-500/8 text-blue-300',
  'border-emerald-500/40 bg-emerald-500/8 text-emerald-300',
];

const BAND_LABEL_COLORS = [
  'text-red-400',
  'text-yellow-400',
  'text-blue-400',
  'text-emerald-400',
];

export default function RubricEditor({ criteria, onChange, onConfirm, onBack, creating }: RubricEditorProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showBandTip, setShowBandTip] = useState(false);

  const totalMax = criteria.reduce((s, c) => s + c.maxMarks, 0);

  // ── Criterion operations ─────────────────────────────────────────────────
  const addCriterion = () => {
    const id = `c_${Date.now()}`;
    const newC: RubricCriterion = {
      id,
      label: '',
      maxMarks: 10,
      bands: autoBands(10),
    };
    onChange([...criteria, newC]);
    setExpandedId(id);
  };

  const removeCriterion = (id: string) => {
    onChange(criteria.filter(c => c.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  const updateCriterion = (id: string, patch: Partial<RubricCriterion>) => {
    onChange(criteria.map(c => {
      if (c.id !== id) return c;
      const updated = { ...c, ...patch };
      // If maxMarks changed, keep bands but clamp their scores
      if (patch.maxMarks !== undefined) {
        updated.bands = autoBands(patch.maxMarks);
      }
      return updated;
    }));
  };

  const updateBand = (criterionId: string, bandIdx: number, patch: Partial<RubricBand>) => {
    onChange(criteria.map(c => {
      if (c.id !== criterionId) return c;
      const bands = c.bands.map((b, i) => i === bandIdx ? { ...b, ...patch } : b);
      return { ...c, bands };
    }));
  };

  const resetToDefault = () => {
    // Deep clone to avoid shared references
    onChange(JSON.parse(JSON.stringify(DEFAULT_RUBRIC_CRITERIA)) as RubricCriterion[]);
    setExpandedId(null);
  };

  // ── Validation ───────────────────────────────────────────────────────────
  const errors: string[] = [];
  criteria.forEach((c, i) => {
    if (!c.label.trim()) errors.push(`Criterion ${i + 1}: label is required`);
    if (c.maxMarks < 1 || c.maxMarks > 100) errors.push(`Criterion ${i + 1}: max marks must be 1–100`);
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            📋 Marking Scheme
          </h4>
          <p className="text-xs text-gray-400 mt-0.5">
            Define criteria and score bands. Total max: <span className="font-bold text-white">{totalMax}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={resetToDefault}
          title="Reset to default rubric"
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300 transition"
        >
          <RotateCcw size={11} />
          Reset to default
        </button>
      </div>

      {/* Band tip */}
      <div className="flex items-start gap-2 bg-indigo-500/8 border border-indigo-500/25 rounded-lg px-3 py-2">
        <Info size={13} className="text-indigo-400 shrink-0 mt-0.5" />
        <p className="text-xs text-indigo-300 leading-relaxed">
          Each criterion has 4 bands (Poor → Excellent). Score ranges auto-split when you set Max Marks.
          Expand a criterion to customise band descriptions and fine-tune score ranges.
        </p>
        <button
          type="button"
          onClick={() => setShowBandTip(v => !v)}
          className="shrink-0 text-indigo-400 hover:text-indigo-300"
        >
          {showBandTip ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {/* Criteria list */}
      <div className="space-y-2">
        {criteria.map((c, idx) => {
          const isOpen = expandedId === c.id;
          return (
            <div
              key={c.id}
              className="border border-slate-700/60 rounded-xl"
            >
              {/* Criterion header row */}
              <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-800/50">
                <span className="text-xs text-gray-500 w-5 shrink-0 text-center font-mono">{idx + 1}</span>
                <input
                  type="text"
                  value={c.label}
                  onChange={e => updateCriterion(c.id, { label: e.target.value })}
                  placeholder="Criterion name…"
                  className="flex-1 min-w-0 bg-transparent border-b border-slate-600 focus:border-indigo-500 text-sm text-white placeholder-gray-500 focus:outline-none py-0.5 transition"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-xs text-gray-500">Max</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={c.maxMarks}
                    onChange={e => updateCriterion(c.id, { maxMarks: Math.max(1, parseInt(e.target.value) || 1) })}
                    className="w-14 bg-slate-700 border border-slate-600 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 text-center"
                  />
                </div>
                {/* Band pills preview */}
                <div className="hidden sm:flex items-center gap-1 shrink-0">
                  {c.bands.map((b, bi) => (
                    <span
                      key={bi}
                      className={`text-[10px] px-1.5 py-0.5 rounded border ${BAND_COLORS[bi]}`}
                    >
                      {b.minScore}–{b.maxScore}
                    </span>
                  ))}
                </div>
                {/* Expand / collapse */}
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : c.id)}
                  className="p-1 rounded text-gray-400 hover:text-white hover:bg-slate-700 transition shrink-0"
                  title="Edit band descriptions"
                >
                  {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {/* Remove — always show so faculty can delete any pre-set criterion (min 1) */}
                {criteria.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCriterion(c.id)}
                    className="p-1 rounded text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition shrink-0"
                    title="Remove criterion"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Band editor — expanded */}
              {isOpen && (
                <div className="px-3 pb-3 pt-2 space-y-2 bg-slate-800/30 border-t border-slate-700/40">
                  <p className="text-[11px] text-gray-500 mb-1">Customise score ranges and descriptions for each band:</p>
                  {c.bands.map((band, bi) => (
                    <div
                      key={bi}
                      className={`flex flex-col sm:flex-row sm:items-center gap-2 border rounded-lg px-3 py-2 ${BAND_COLORS[bi]}`}
                    >
                      <span className={`text-xs font-semibold w-20 shrink-0 ${BAND_LABEL_COLORS[bi]}`}>
                        {band.label}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={c.maxMarks}
                          value={band.minScore}
                          onChange={e => updateBand(c.id, bi, { minScore: parseInt(e.target.value) || 0 })}
                          className="w-12 bg-slate-800/60 border border-slate-600/50 rounded px-1.5 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 text-center"
                        />
                        <span className="text-xs text-gray-500">–</span>
                        <input
                          type="number"
                          min={0}
                          max={c.maxMarks}
                          value={band.maxScore}
                          onChange={e => updateBand(c.id, bi, { maxScore: parseInt(e.target.value) || 0 })}
                          className="w-12 bg-slate-800/60 border border-slate-600/50 rounded px-1.5 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 text-center"
                        />
                      </div>
                      <input
                        type="text"
                        value={band.description}
                        onChange={e => updateBand(c.id, bi, { description: e.target.value })}
                        placeholder="Describe this performance level…"
                        maxLength={300}
                        className="flex-1 bg-slate-800/60 border border-slate-600/50 rounded px-2 py-1 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add criterion */}
      {criteria.length < 10 && (
        <button
          type="button"
          onClick={addCriterion}
          className="w-full flex items-center justify-center gap-2 py-2.5 border border-dashed border-slate-600 hover:border-indigo-500/50 rounded-xl text-xs text-gray-400 hover:text-indigo-300 transition"
        >
          <PlusCircle size={13} />
          Add Criterion
        </button>
      )}

      {/* Errors */}
      {errors.length > 0 && (
        <div className="space-y-1">
          {errors.map((e, i) => (
            <p key={i} className="text-xs text-red-400 flex items-center gap-1">
              <AlertCircle size={11} /> {e}
            </p>
          ))}
        </div>
      )}

      {/* Summary bar */}
      <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-700/40 border border-slate-600/40">
        <span className="text-xs text-gray-400">
          {criteria.length} criterion{criteria.length !== 1 ? 'a' : ''} · Total max marks
        </span>
        <span className="text-sm font-bold text-white">{totalMax}</span>
      </div>

      {/* Action buttons */}
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300 text-xs transition"
        >
          ← Back
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={errors.length > 0 || creating}
          className="flex-1 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-medium transition disabled:opacity-40"
        >
          {creating ? 'Creating…' : 'Confirm Marking Scheme & Create Group →'}
        </button>
      </div>
    </div>
  );
}
