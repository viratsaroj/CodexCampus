// ─── Rubric Storage ───────────────────────────────────────────────────────────
// All data lives in localStorage — no backend changes required.
// Keys:
//   codexcampus_rubric_templates  → RubricTemplate[]
//   codexcampus_group_rubric_map  → Record<groupId, templateId>
//   codexcampus_project_scores    → Record<projectId, CriterionScore[]>
import { getValidToken } from './api';

export interface RubricBand {
  label: string;       // e.g. "Excellent"
  minScore: number;    // e.g. 9
  maxScore: number;    // e.g. 10
  description: string; // rubric descriptor text
}

export interface RubricCriterion {
  id: string;
  label: string;       // e.g. "Utility of Internship"
  maxMarks: number;    // e.g. 10
  bands: RubricBand[]; // always 4 bands: Poor, Fair, Very Good, Excellent
}

export interface RubricTemplate {
  id: string;
  name: string;        // e.g. "Mini Project / Internship Rubric"
  criteria: RubricCriterion[];
  createdAt: string;   // ISO timestamp
}

// Per-project per-criterion score saved locally
export interface CriterionScore {
  criterionId: string;
  bandLabel: string;   // which band was selected
  score: number;       // actual numeric score (may be overridden within band range)
}

// ── Default rubric from the Mini Project/Internship rubric image ──────────────
export const DEFAULT_RUBRIC_CRITERIA: RubricCriterion[] = [
  {
    id: 'utility',
    label: 'Utility of Internship',
    maxMarks: 10,
    bands: [
      {
        label: 'Poor', minScore: 1, maxScore: 3,
        description: 'Provides study on some general topic of information Technology',
      },
      {
        label: 'Fair', minScore: 4, maxScore: 5,
        description: 'Provides exposure to emerging IT skills',
      },
      {
        label: 'Very Good', minScore: 6, maxScore: 8,
        description: 'Provides exposure to research based IT techniques',
      },
      {
        label: 'Excellent', minScore: 9, maxScore: 10,
        description: 'Developed an IT solution to the given problem',
      },
    ],
  },
  {
    id: 'oratory',
    label: 'Oratory Skills & Audience Interaction',
    maxMarks: 10,
    bands: [
      {
        label: 'Poor', minScore: 1, maxScore: 3,
        description: "Audience can't hear presentation; speaker uncomfortable; reads slides word for word; completely lost audience attention",
      },
      {
        label: 'Fair', minScore: 4, maxScore: 5,
        description: 'Difficult to hear; nervous and reads slides; difficulty holding audience attention; lengthy answers',
      },
      {
        label: 'Very Good', minScore: 6, maxScore: 8,
        description: 'Clear voice but not as expressive; a little nervous; held audience attention most of the time; polite in answering questions',
      },
      {
        label: 'Excellent', minScore: 9, maxScore: 10,
        description: "Clear, expressive voice; poised, good posture; held audience's attention throughout; listened carefully and responded directly to questions",
      },
    ],
  },
  {
    id: 'organization',
    label: 'Organization',
    maxMarks: 10,
    bands: [
      {
        label: 'Poor', minScore: 1, maxScore: 3,
        description: 'Little or no organization; difficult to follow; missing or ineffective introduction; key points unclear',
      },
      {
        label: 'Fair', minScore: 4, maxScore: 5,
        description: 'Some problems with sequencing; lacks clear transitions; incomplete or overly detailed introduction',
      },
      {
        label: 'Very Good', minScore: 6, maxScore: 8,
        description: 'Most information presented in logical sequence; clear introduction; adequate background; some irrelevant information',
      },
      {
        label: 'Excellent', minScore: 9, maxScore: 10,
        description: 'Presented in logical sequence; introduction and background give proper context; key points and conclusions are clear and well developed',
      },
    ],
  },
  {
    id: 'documentation',
    label: 'Documentation',
    maxMarks: 10,
    bands: [
      {
        label: 'Poor', minScore: 1, maxScore: 3,
        description: 'Both learning objectives and outcomes not explained clearly',
      },
      {
        label: 'Fair', minScore: 4, maxScore: 5,
        description: 'Partially explained learning objectives and outcomes',
      },
      {
        label: 'Very Good', minScore: 6, maxScore: 8,
        description: 'Clearly explained learning objectives but partially explained learning outcomes',
      },
      {
        label: 'Excellent', minScore: 9, maxScore: 10,
        description: 'Clearly explained learning objectives and outcomes',
      },
    ],
  },
];

// ── Storage helpers ───────────────────────────────────────────────────────────
const TEMPLATES_KEY = 'codexcampus_rubric_templates';
const GROUP_MAP_KEY = 'codexcampus_group_rubric_map';
const SCORES_KEY    = 'codexcampus_project_scores';

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}

export const getAllTemplates = (): RubricTemplate[] =>
  readJSON<RubricTemplate[]>(TEMPLATES_KEY, []);

export const saveTemplate = (t: RubricTemplate): void => {
  const all = getAllTemplates().filter(x => x.id !== t.id);
  localStorage.setItem(TEMPLATES_KEY, JSON.stringify([t, ...all]));
};

export const getGroupRubricMap = (): Record<string, string> =>
  readJSON<Record<string, string>>(GROUP_MAP_KEY, {});

export const setGroupRubric = (groupId: number, templateId: string): void => {
  const map = getGroupRubricMap();
  map[String(groupId)] = templateId;
  localStorage.setItem(GROUP_MAP_KEY, JSON.stringify(map));
};

export const getTemplateForGroup = (groupId: number): RubricTemplate | null => {
  const map  = getGroupRubricMap();
  const tid  = map[String(groupId)];
  if (!tid) return null;
  return getAllTemplates().find(t => t.id === tid) ?? null;
};

// Per-project criterion scores
export const getProjectScores = (projectId: number): CriterionScore[] => {
  const all = readJSON<Record<string, CriterionScore[]>>(SCORES_KEY, {});
  return all[String(projectId)] ?? [];
};

export const saveProjectScores = (projectId: number, scores: CriterionScore[]): void => {
  const all = readJSON<Record<string, CriterionScore[]>>(SCORES_KEY, {});
  all[String(projectId)] = scores;
  localStorage.setItem(SCORES_KEY, JSON.stringify(all));
};

// ── Server sync helpers ───────────────────────────────────────────────────────
// syncToServer: fire-and-forget — call after any localStorage write.
// loadFromServer: call once on mount — merges DB data into localStorage so the
//   faculty's rubric works on any browser / device / after clearing site data.

const _apiBase = (): string => {
  try {
    return (import.meta as unknown as { env: Record<string, string> }).env?.VITE_API_URL
      ?? 'http://localhost:5000';
  } catch { return 'http://localhost:5000'; }
};

export const syncToServer = (): void => {
  const token = getValidToken();
  if (!token) return;
  const body = JSON.stringify({
    templates:      localStorage.getItem(TEMPLATES_KEY) ?? '[]',
    group_map:      localStorage.getItem(GROUP_MAP_KEY) ?? '{}',
    project_scores: localStorage.getItem(SCORES_KEY)   ?? '{}',
  });
  // Fire-and-forget — never throws so callers stay synchronous
  fetch(`${_apiBase()}/api/evaluations/rubric-data`, {
    method:  'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body,
  }).catch(() => { /* non-fatal — localStorage is still the source of truth locally */ });
};

export const loadFromServer = async (): Promise<void> => {
  const token = getValidToken();
  if (!token) return;
  try {
    // Use the department-wide endpoint so every faculty member in the same
    // department can see rubric criteria scores entered by any colleague.
    // This fixes blank rubric columns when a faculty who didn't create the
    // evaluation group tries to export.
    const res = await fetch(`${_apiBase()}/api/evaluations/rubric-data/department`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data = await res.json() as { templates?: string; group_map?: string; project_scores?: string };

    // Templates + group map: server (merged dept view) is authoritative — overwrite local
    if (data.templates && data.templates !== '[]') {
      localStorage.setItem(TEMPLATES_KEY, data.templates);
    }
    if (data.group_map && data.group_map !== '{}') {
      localStorage.setItem(GROUP_MAP_KEY, data.group_map);
    }

    // Project scores: merge so neither side loses entries.
    // Local key wins on conflict (most recent marking session takes precedence).
    if (data.project_scores && data.project_scores !== '{}') {
      try {
        const remote = JSON.parse(data.project_scores) as Record<string, CriterionScore[]>;
        const local  = readJSON<Record<string, CriterionScore[]>>(SCORES_KEY, {});
        const merged = { ...remote, ...local };
        localStorage.setItem(SCORES_KEY, JSON.stringify(merged));
      } catch { /* non-fatal */ }
    }
  } catch { /* non-fatal — degraded to localStorage-only on network failure */ }
};
