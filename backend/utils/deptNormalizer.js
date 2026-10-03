// Shared department normalisation — used by auth (register) and projects (dept filter).
// Maps every known alias → canonical abbreviation.

const DEPT_ALIASES = {
  // Information Technology
  'information technology': 'IT',
  'info technology':        'IT',
  'info tech':              'IT',
  'infotech':               'IT',
  'it':                     'IT',

  // Computer Science
  'computer science':                    'CS',
  'computer science and engineering':    'CSE',
  'computer science & engineering':      'CSE',
  'computer science engineering':        'CSE',
  'cse':                                 'CSE',
  'cs':                                  'CS',

  // Electronics & Communication
  'electronics and communication engineering': 'ECE',
  'electronics & communication engineering':   'ECE',
  'electronics and communication':             'ECE',
  'electronics & communication':               'ECE',
  'ece':                                        'ECE',

  // Electrical Engineering
  'electrical engineering':              'EE',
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

  // Artificial Intelligence & Machine Learning
  'artificial intelligence and machine learning': 'AIML',
  'artificial intelligence & machine learning':   'AIML',
  'ai and ml':                                    'AIML',
  'ai & ml':                                      'AIML',
  'aiml':                                         'AIML',
  'ai/ml':                                        'AIML',

  // Data Science
  'data science': 'DS',
  'ds':           'DS',

  // Master of Computer Applications
  'master of computer applications': 'MCA',
  'mca':                             'MCA',

  // Master of Business Administration
  'master of business administration': 'MBA',
  'mba':                               'MBA',

  // Bachelor of Business Administration
  'bachelor of business administration': 'BBA',
  'bba':                                 'BBA',
};

// Returns the canonical department abbreviation, or derives one from initials.
const normalizeDept = (department) => {
  const key = (department || '').trim().toLowerCase();
  if (DEPT_ALIASES[key]) return DEPT_ALIASES[key];
  // Fallback: take initials of each word, uppercase, max 4 chars
  return key.split(/\s+/)
    .map(w => w.replace(/[^a-z]/g, '')[0] || '')
    .join('').toUpperCase().slice(0, 4) || 'DEPT';
};

module.exports = { normalizeDept };
