'use client';
// ================================================================
// RubricEditor — Rubric template creator for faculty
// Loads from GET /api/evaluations/rubric-data
// Saves via PUT /api/evaluations/rubric-data
// ================================================================
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Save } from 'lucide-react';
import { api } from '@/lib/api';

interface Criterion {
  id: string;
  name: string;
  max_points: number;
}

interface RubricTemplate {
  id: string;
  name: string;
  criteria: Criterion[];
}

interface EvaluationGroup {
  id: number;
  name: string;
  code: string;
}

interface RubricDataResponse {
  templates: string;   // JSON string
  group_map: string;   // JSON string
  project_scores: string;
}

interface GroupsResponse {
  groups: EvaluationGroup[];
}

function makeId() {
  return Math.random().toString(36).slice(2, 9);
}

export function RubricEditor() {
  const qc = useQueryClient();

  // Load saved rubric data
  const { data: rubricData, isLoading } = useQuery<RubricDataResponse>({
    queryKey: ['rubric-data'],
    queryFn: () => api.get('/api/evaluations/rubric-data'),
  });

  // Load active groups (for assign-to-group dropdown)
  const { data: groupsData } = useQuery<GroupsResponse>({
    queryKey: ['eval-groups-mine'],
    queryFn: () => api.get('/api/evaluations/groups/mine'),
  });

  const [templateName, setTemplateName] = useState('');
  const [criteria, setCriteria] = useState<Criterion[]>([
    { id: makeId(), name: '', max_points: 10 },
  ]);
  const [savedTemplates, setSavedTemplates] = useState<RubricTemplate[]>([]);
  const [groupMap, setGroupMap] = useState<Record<string, string>>({}); // groupId -> templateId
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  // Seed state from loaded data
  useEffect(() => {
    if (!rubricData) return;
    try {
      const tmpl = JSON.parse(rubricData.templates || '[]') as RubricTemplate[];
      setSavedTemplates(tmpl);
    } catch { /* ignore malformed */ }
    try {
      const gmap = JSON.parse(rubricData.group_map || '{}') as Record<string, string>;
      setGroupMap(gmap);
    } catch { /* ignore malformed */ }
  }, [rubricData]);

  const saveMutation = useMutation({
    mutationFn: (body: { templates: string; group_map: string }) =>
      api.put('/api/evaluations/rubric-data', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rubric-data'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'Failed to save rubric.');
    },
  });

  const addCriterion = () =>
    setCriteria((prev) => [...prev, { id: makeId(), name: '', max_points: 10 }]);

  const removeCriterion = (id: string) =>
    setCriteria((prev) => prev.filter((c) => c.id !== id));

  const updateCriterion = (id: string, field: keyof Omit<Criterion, 'id'>, value: string | number) =>
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );

  const handleSaveTemplate = () => {
    setError('');
    if (!templateName.trim()) {
      setError('Template name is required.');
      return;
    }
    const invalid = criteria.some((c) => !c.name.trim() || c.max_points <= 0);
    if (invalid) {
      setError('All criteria need a name and positive max points.');
      return;
    }

    const newTemplate: RubricTemplate = {
      id: makeId(),
      name: templateName.trim(),
      criteria: criteria.map((c) => ({
        id: c.id,
        name: c.name.trim(),
        max_points: c.max_points,
      })),
    };

    const updatedTemplates = [...savedTemplates, newTemplate];
    setSavedTemplates(updatedTemplates);

    saveMutation.mutate({
      templates: JSON.stringify(updatedTemplates),
      group_map: JSON.stringify(groupMap),
    });

    // Reset form
    setTemplateName('');
    setCriteria([{ id: makeId(), name: '', max_points: 10 }]);
  };

  const handleDeleteTemplate = (templateId: string) => {
    const updatedTemplates = savedTemplates.filter((t) => t.id !== templateId);
    // Remove from groupMap as well
    const updatedMap = { ...groupMap };
    for (const gid of Object.keys(updatedMap)) {
      if (updatedMap[gid] === templateId) delete updatedMap[gid];
    }
    setSavedTemplates(updatedTemplates);
    setGroupMap(updatedMap);
    saveMutation.mutate({
      templates: JSON.stringify(updatedTemplates),
      group_map: JSON.stringify(updatedMap),
    });
  };

  const handleAssignGroupTemplate = (groupId: string, templateId: string) => {
    const updatedMap = { ...groupMap, [groupId]: templateId };
    if (!templateId) delete updatedMap[groupId];
    setGroupMap(updatedMap);
    saveMutation.mutate({
      templates: JSON.stringify(savedTemplates),
      group_map: JSON.stringify(updatedMap),
    });
  };

  if (isLoading) {
    return (
      <div className="glass rounded-2xl p-6 space-y-3">
        <div className="h-5 w-32 bg-slate-800 rounded animate-pulse" />
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-10 bg-slate-800 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  const groups = groupsData?.groups ?? [];

  return (
    <div className="glass rounded-2xl p-6 space-y-6">
      <h2 className="text-lg font-bold text-white">Rubric Editor</h2>

      {/* Create template form */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider">New Template</h3>

        <div>
          <label className="block text-xs text-gray-500 mb-1">Template Name</label>
          <input
            type="text"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            placeholder="e.g. FYP Final Evaluation"
            className="w-full bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs text-gray-500">Criteria</label>
          {criteria.map((c, idx) => (
            <div key={c.id} className="flex gap-2 items-center">
              <input
                type="text"
                value={c.name}
                onChange={(e) => updateCriterion(c.id, 'name', e.target.value)}
                placeholder={`Criterion ${idx + 1}`}
                className="flex-1 bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
              />
              <input
                type="number"
                min={1}
                value={c.max_points}
                onChange={(e) => updateCriterion(c.id, 'max_points', Number(e.target.value))}
                className="w-20 bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                title="Max points"
              />
              <button
                type="button"
                onClick={() => removeCriterion(c.id)}
                disabled={criteria.length === 1}
                className="text-gray-500 hover:text-red-400 disabled:opacity-30 transition p-1"
                aria-label="Remove criterion"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={addCriterion}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition mt-1"
          >
            <Plus size={13} aria-hidden="true" /> Add Criterion
          </button>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <button
          type="button"
          onClick={handleSaveTemplate}
          disabled={saveMutation.isPending}
          className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
        >
          <Save size={14} aria-hidden="true" />
          {saveMutation.isPending ? 'Saving…' : saved ? '✓ Saved' : 'Save Template'}
        </button>
      </div>

      {/* Saved templates list */}
      {savedTemplates.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-slate-700/50">
          <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider">Saved Templates</h3>
          {savedTemplates.map((tmpl) => (
            <div key={tmpl.id} className="bg-slate-800/50 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-white">{tmpl.name}</p>
                <button
                  type="button"
                  onClick={() => handleDeleteTemplate(tmpl.id)}
                  className="text-gray-500 hover:text-red-400 transition p-1"
                  aria-label={`Delete template ${tmpl.name}`}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </div>
              <ul className="space-y-0.5">
                {tmpl.criteria.map((c) => (
                  <li key={c.id} className="flex items-center justify-between text-xs text-gray-400">
                    <span>{c.name}</span>
                    <span className="text-gray-500">{c.max_points} pts</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Assign template to group */}
      {groups.length > 0 && savedTemplates.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-slate-700/50">
          <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider">Assign Template to Group</h3>
          {groups.map((g) => (
            <div key={g.id} className="flex items-center gap-3 flex-wrap">
              <span className="text-sm text-gray-300 min-w-[160px]">{g.name}</span>
              <select
                value={groupMap[String(g.id)] ?? ''}
                onChange={(e) => handleAssignGroupTemplate(String(g.id), e.target.value)}
                className="bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
              >
                <option value="">— No template —</option>
                {savedTemplates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
