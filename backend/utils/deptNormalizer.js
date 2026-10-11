// Shared department normalisation — used by auth (register) and projects (dept filter).
// Maps every known alias → canonical abbreviation.
// Canonical values (used in dropdown): CSE, IT, AIML, DS, IOT, MCA, MBA
// Legacy values (kept for old DB rows only): ECE, EE, EEE, ME, CE, CS, BBA

const DEPT_ALIASES = {
  // ── Information Technology ───────────────────────────────────────────────
  'information technology': 'IT',
  'info technology':        'IT',
  'info tech':              'IT',
  'infotech':               'IT',
  'it':                     'IT',

  // ── Computer Science & Engineering ───────────────────────────────────────
  'computer science and engineering':    'CSE',
  'computer science & engineering':      'CSE',
  'computer science engineering':        'CSE',
  'cse':                                 'CSE',
  // 'cs' and 'computer science' alone → CSE (merged, no standalone CS in dropdown)
  'computer science':                    'CSE',
  'cs':                                  'CSE',

  // ── Artificial Intelligence & Machine Learning ────────────────────────────
  'artificial intelligence and machine learning': 'AIML',
  'artificial intelligence & machine learning':   'AIML',
  'ai and ml':                                    'AIML',
  'ai & ml':                                      'AIML',
  'aiml':                                         'AIML',
  'ai/ml':                                        'AIML',
  'cse-aiml':                                     'AIML',
  'cse aiml':                                     'AIML',
  'cse-ai/ml':                                    'AIML',
  'computer science aiml':                        'AIML',
  'computer science and machine learning':        'AIML',
  'artificial intelligence':                      'AIML',

  // ── Data Science ──────────────────────────────────────────────────────────
  'data science':           'DS',
  'ds':                     'DS',
  'cse-ds':                 'DS',
  'cse ds':                 'DS',
  'cse data science':       'DS',
  'computer science data science': 'DS',

  // ── Internet of Things ────────────────────────────────────────────────────
  'internet of things':     'IOT',
  'iot':                    'IOT',
  'cse-iot':                'IOT',
  'cse iot':                'IOT',
  'cse internet of things': 'IOT',

  // ── Master of Computer Applications ──────────────────────────────────────
  'master of computer applications': 'MCA',
  'mca':                             'MCA',

  // ── Master of Business Administration ────────────────────────────────────
  'master of business administration': 'MBA',
  'mba':                               'MBA',

  // ── LEGACY — kept so existing DB rows still normalise; not in dropdown ───
  // Electronics & Communication
  'electronics and communication engineering': 'ECE',
  'electronics & communication engineering':   'ECE',
  'electronics and communication':             'ECE',
  'electronics & communication':               'ECE',
  'ece':                                        'ECE',

  // Electrical Engineering
  'electrical engineering':                 'EE',
  'electrical and electronics engineering': 'EEE',
  'electrical & electronics engineering':   'EEE',
  'eee':                                    'EEE',
  'ee':                                     'EE',

  // Mechanical Engineering
  'mechanical engineering': 'ME',
  'me':                     'ME',

  // Civil Engineering
  'civil engineering': 'CE',
  'ce':                'CE',

  // Bachelor of Business Administration
  'bachelor of business administration': 'BBA',
  'bba':                                 'BBA',
};

// Returns the canonical department abbreviation, or derives one from initials.
const normalizeDept = (department) => {
  const key = (department || '').trim().toLowerCase();
  if (DEPT_ALIASES[key]) return DEPT_ALIASES[key];
  // Fallback: take initials of each word/token, uppercase, max 4 chars
  // Split on whitespace, hyphens, slashes, and dots so e.g. "cse-aiml" → ["cse","aiml"] → "CA"
  return key.split(/[\s\-\/\.]+/)
    .map(w => w.replace(/[^a-z]/g, '')[0] || '')
    .join('').toUpperCase().slice(0, 4) || 'DEPT';
};

module.exports = { normalizeDept };
