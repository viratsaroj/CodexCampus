// ─── RubricMarkEditor ─────────────────────────────────────────────────────────
// Inline mark-editor panel that replaces the plain "Marks / Out of" inputs
// when the active evaluation group has a rubric template attached.
//
// Props:
//   template     — the RubricTemplate for the group
//   initialScores — existing per-criterion scores (for editing saved marks)
//   remarkInput   — current remark text
//   savingMark    — is the save API call in-flight?
//   markError     — validation / server error string
//   onSave        — (scores, total, maxTotal, remark) → void
//   onCancel      — close editor
//   onRemarkChange
import { useState, useEffect } from 'react';
import { AlertCircle, ChevronDown, Info } from 'lucide-react';
import { RubricTemplate, RubricCriterion, RubricBand, CriterionScore } from '../utils/rubricStorage';

interface RubricMarkEditorProps {
  template: RubricTemplate;
  initialScores: CriterionScore[];
  remarkInput: string;
  savingMark: boolean;
  markError: string;
  onSave: (scores: CriterionScore[], total: number, maxTotal: number, remark: string) => void;
  onCancel: () => void;
  onRemarkChange: (v: string) => void;
  isGroupProject?: boolean;
  memberCount?: number;
}

const BAND_IDLE   = 'border-slate-600/60 bg-slate-700/30 text-gray-400 hover:border-slate-500 hover:text-gray-200';
const BAND_ACTIVE = [
  'border-red-500/60 bg-red-500/15 text-red-300',
  'border-yellow-500/60 bg-yellow-500/15 text-yellow-300',
  'border-blue-500/60 bg-blue-500/15 text-blue-300',
  'border-emerald-500/60 bg-emerald-500/15 text-emerald-300',
];
const BAND_LABELS = ['Poor', 'Fair', 'Very Good', 'Excellent'];

function bandIndex(band: RubricBand): number {
  return BAND_LABELS.indexOf(band.label);
}

function midScore(band: RubricBand): number {
  return Math.round((band.minScore + band.maxScore) / 2);
}

export default function RubricMarkEditor({
  template,
  initialScores,
  remarkInput,
  savingMark,
  markError,
  onSave,
  onCancel,
  onRemarkChange,
  isGroupProject,
  memberCount,
}: RubricMarkEditorProps) {
  // Local state: map criterionId → { bandLabel, score }
  const [scores, setScores] = useState<Record<string, { bandLabel: string; score: number }>>(() => {
    const init: Record<string, { bandLabel: string; score: number }> = {};
    for (const s of initialScores) {
      init[s.criterionId] = { bandLabel: s.bandLabel, score: s.score };
    }
    return init;
  });

  // Tooltip: which criterion's band description is expanded
  const [expandedTip, setExpandedTip] = useState<string | null>(null);

  // Re-init if initialScores change (switching between projects while one editor is open)
  useEffect(() => {
    const init: Record<string, { bandLabel: string; score: number }> = {};
    for (const s of initialScores) {
      init[s.criterionId] = { bandLabel: s.bandLabel, score: s.score };
    }
    setScores(init);
  }, [initialScores]);

  const totalMax = template.criteria.reduce((s, c) => s + c.maxMarks, 0);
  const total = template.criteria.reduce((s, c) => s + (scores[c.id]?.score ?? 0), 0);
  const allSet = template.criteria.every(c => scores[c.id] !== undefined);
  const pct = totalMax > 0 ? Math.round((total / totalMax) * 100) : 0;

  const selectBand = (criterion: RubricCriterion, band: RubricBand) => {
    setScores(prev => ({
      ...prev,
      [criterion.id]: { bandLabel: band.label, score: midScore(band) },
    }));
  };

  const overrideScore = (criterionId: string, raw: string) => {
    const v = parseFloat(raw);
    if (isNaN(v)) return;
    setScores(prev => {
      const cur = prev[criterionId];
      return { ...prev, [criterionId]: { bandLabel: cur?.bandLabel ?? '', score: v } };
    });
  };

  const handleSave = () => {
    const scoreArr: CriterionScore[] = template.criteria.map(c => ({
      criterionId: c.id,
      bandLabel: scores[c.id]?.bandLabel ?? '',
      score: scores[c.id]?.score ?? 0,
    }));
    onSave(scoreArr, total, totalMax, remarkInput);
  };

  // Progress colour
  const pctColor = pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-blue-500' : pct >= 25 ? 'bg-yellow-500' : 'bg-red-500';

  return (
    <div className="border-t border-slate-700/60 pt-4 space-y-4" onClick={e => e.stopPropagation()}>

      {/* Group notice */}
      {isGroupProject && memberCount && memberCount > 1 && (
        <p className="text-xs text-violet-300/80 flex items-center gap-1">
          <span className="text-violet-400">●</span>
          This mark will apply to all {memberCount} group members.
        </p>
      )}

      {/* Rubric template name */}
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-gray-500 font-medium uppercase tracking-wider">
          Rubric: {template.name}
        </span>
        <span className="text-[11px] text-gray-600">· {template.criteria.length} criteria · /{totalMax}</span>
      </div>

      {/* Criteria */}
      <div className="space-y-3">
        {template.criteria.map((c, cIdx) => {
          const sel = scores[c.id];
          const selBand = sel ? c.bands.find(b => b.label === sel.bandLabel) : undefined;
          const tipOpen = expandedTip === c.id;

          return (
            <div key={c.id} className="border border-slate-700/50 rounded-xl overflow-hidden">
              {/* Criterion header */}
              <div className="flex items-center justify-between px-3 py-2 bg-slate-800/50">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs text-gray-500 font-mono w-5 shrink-0 text-center">{cIdx + 1}</span>
                  <span className="text-sm font-medium text-white truncate">{c.label}</span>
                  <span className="text-xs text-gray-500 shrink-0">/ {c.maxMarks}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {sel && (
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-gray-400">Score:</span>
                      <input
                        type="number"
                        min={0}
                        max={c.maxMarks}
                        step={0.5}
                        value={sel.score}
                        onChange={e => overrideScore(c.id, e.target.value)}
                        className="w-14 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 text-center"
                      />
                    </div>
                  )}
                  {/* Band description tooltip toggle */}
                  {selBand?.description && (
                    <button
                      type="button"
                      onClick={() => setExpandedTip(tipOpen ? null : c.id)}
                      className="text-gray-500 hover:text-indigo-400 transition"
                      title="View band description"
                    >
                      {tipOpen ? <ChevronDown size={13} /> : <Info size={13} />}
                    </button>
                  )}
                </div>
              </div>

              {/* Band description tooltip */}
              {tipOpen && selBand?.description && (
                <div className="px-3 py-2 bg-indigo-500/6 border-b border-indigo-500/20 text-xs text-indigo-300 leading-relaxed">
                  <span className="font-semibold text-indigo-400">{selBand.label}: </span>
                  {selBand.description}
                </div>
              )}

              {/* Band selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3">
                {c.bands.map((band) => {
                  const bi = bandIndex(band);
                  const isSelected = sel?.bandLabel === band.label;
                  return (
                    <button
                      key={band.label}
                      type="button"
                      onClick={() => selectBand(c, band)}
                      className={`flex flex-col items-center py-2.5 px-2 rounded-lg border text-center transition ${
                        isSelected ? BAND_ACTIVE[bi >= 0 ? bi : 3] : BAND_IDLE
                      }`}
                    >
                      <span className="text-xs font-semibold">{band.label}</span>
                      <span className="text-[11px] mt-0.5 opacity-75">
                        {band.minScore}–{band.maxScore}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Progress bar + total */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-400">Total Score</span>
          <span className={`font-bold text-sm ${allSet ? 'text-white' : 'text-gray-500'}`}>
            {total} / {totalMax}
            {allSet && <span className="text-gray-400 font-normal ml-1">({pct}%)</span>}
          </span>
        </div>
        <div className="w-full bg-slate-700/50 rounded-full h-1.5">
          <div
            className={`h-1.5 rounded-full transition-all duration-300 ${allSet ? pctColor : 'bg-slate-600'}`}
            style={{ width: allSet ? `${pct}%` : '0%' }}
          />
        </div>
        {!allSet && (
          <p className="text-[11px] text-gray-500">
            {template.criteria.filter(c => !scores[c.id]).length} criterion{
              template.criteria.filter(c => !scores[c.id]).length !== 1 ? 'a' : ''
            } remaining
          </p>
        )}
      </div>

      {/* Remarks */}
      <div>
        <label className="text-xs text-gray-500 mb-1 block">Remarks (optional)</label>
        <input
          type="text"
          value={remarkInput}
          onChange={e => onRemarkChange(e.target.value)}
          placeholder="e.g. Good frontend work, clear explanation"
          maxLength={500}
          className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Error */}
      {markError && (
        <p className="text-xs text-red-400 flex items-center gap-1">
          <AlertCircle size={11} /> {markError}
        </p>
      )}

      {/* Action buttons */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={savingMark || !allSet}
          className="px-4 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-medium transition disabled:opacity-40"
          title={!allSet ? 'Please select a band for each criterion' : ''}
        >
          {savingMark ? 'Saving…' : 'Save Mark'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300 text-xs transition"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
