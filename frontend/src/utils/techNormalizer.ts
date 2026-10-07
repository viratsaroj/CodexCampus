// Canonical tech stack name map — mirrors backend/utils/techNormalizer.js
// Keys are lowercase (trimmed). Values are the canonical display name.
const TECH_ALIASES: Record<string, string> = {
  // JavaScript ecosystem
  javascript:            'JavaScript',
  js:                    'JavaScript',
  typescript:            'TypeScript',
  ts:                    'TypeScript',
  nodejs:                'Node.js',
  'node.js':             'Node.js',
  'node js':             'Node.js',
  node:                  'Node.js',
  expressjs:             'Express.js',
  'express.js':          'Express.js',
  'express js':          'Express.js',
  express:               'Express.js',
  nextjs:                'Next.js',
  'next.js':             'Next.js',
  'next js':             'Next.js',
  reactjs:               'React',
  'react.js':            'React',
  'react js':            'React',
  react:                 'React',
  // version suffixes like "react 18", "react 17", etc.
  vuejs:                 'Vue.js',
  'vue.js':              'Vue.js',
  'vue js':              'Vue.js',
  vue:                   'Vue.js',
  angular:               'Angular',
  angularjs:             'Angular',
  svelte:                'Svelte',
  sveltekit:             'SvelteKit',

  // Python
  python:                'Python',
  py:                    'Python',
  django:                'Django',
  flask:                 'Flask',
  fastapi:               'FastAPI',
  'fast api':            'FastAPI',

  // Databases
  mongodb:               'MongoDB',
  mongo:                 'MongoDB',
  'mongo db':            'MongoDB',
  postgresql:            'PostgreSQL',
  postgres:              'PostgreSQL',
  psql:                  'PostgreSQL',
  mysql:                 'MySQL',
  sqlite:                'SQLite',
  sqlite3:               'SQLite',
  redis:                 'Redis',
  firebase:              'Firebase',
  supabase:              'Supabase',

  // Mobile
  reactnative:           'React Native',
  'react native':        'React Native',
  flutter:               'Flutter',
  dart:                  'Dart',
  kotlin:                'Kotlin',
  swift:                 'Swift',
  android:               'Android',
  ios:                   'iOS',

  // Cloud & DevOps
  aws:                   'AWS',
  'amazon web services': 'AWS',
  gcp:                   'GCP',
  'google cloud':        'GCP',
  azure:                 'Azure',
  docker:                'Docker',
  kubernetes:            'Kubernetes',
  k8s:                   'Kubernetes',
  'github actions':      'GitHub Actions',
  'ci/cd':               'CI/CD',
  cicd:                  'CI/CD',

  // AI / ML
  'machine learning':    'Machine Learning',
  ml:                    'Machine Learning',
  'deep learning':       'Deep Learning',
  dl:                    'Deep Learning',
  tensorflow:            'TensorFlow',
  tensorflow2:           'TensorFlow',
  pytorch:               'PyTorch',
  'scikit-learn':        'Scikit-learn',
  sklearn:               'Scikit-learn',
  opencv:                'OpenCV',
  'open cv':             'OpenCV',
  nlp:                   'NLP',
  'computer vision':     'Computer Vision',

  // Other languages & tools
  java:                  'Java',
  'c++':                 'C++',
  cpp:                   'C++',
  'c#':                  'C#',
  csharp:                'C#',
  'c sharp':             'C#',
  php:                   'PHP',
  html:                  'HTML',
  html5:                 'HTML',
  css:                   'CSS',
  css3:                  'CSS',
  tailwind:              'Tailwind CSS',
  tailwindcss:           'Tailwind CSS',
  'tailwind css':        'Tailwind CSS',
  bootstrap:             'Bootstrap',
  materialui:            'Material UI',
  'material ui':         'Material UI',
  mui:                   'Material UI',
  graphql:               'GraphQL',
  'rest api':            'REST API',
  restapi:               'REST API',
  rest:                  'REST API',
  git:                   'Git',
  github:                'GitHub',
  linux:                 'Linux',
  arduino:               'Arduino',
  'raspberry pi':        'Raspberry Pi',
  iot:                   'IoT',
  blockchain:            'Blockchain',
  solidity:              'Solidity',
  rust:                  'Rust',
  go:                    'Go',
  golang:                'Go',
  r:                     'R',
  matlab:                'MATLAB',
  unity:                 'Unity',
  unreal:                'Unreal Engine',
  'unreal engine':       'Unreal Engine',
  'socket.io':           'Socket.io',
  socketio:              'Socket.io',
  'socket io':           'Socket.io',
};

// Regex aliases for patterns that can't be expressed as exact keys
// (e.g. "React 18", "React 17", "React 16" → "React")
const TECH_REGEX_ALIASES: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /^react\s+\d[\d.]*$/i,        canonical: 'React'        },
  { pattern: /^vue\s+\d[\d.]*$/i,          canonical: 'Vue.js'       },
  { pattern: /^angular\s+\d[\d.]*$/i,      canonical: 'Angular'      },
  { pattern: /^node\.?js\s+\d[\d.]*$/i,    canonical: 'Node.js'      },
  { pattern: /^tailwindcss\b.*/i,          canonical: 'Tailwind CSS' },
  { pattern: /^tailwind\s+css\b.*/i,       canonical: 'Tailwind CSS' },
  { pattern: /^next\.?js\s+\d[\d.]*$/i,    canonical: 'Next.js'      },
  { pattern: /^python\s+\d[\d.]*$/i,       canonical: 'Python'       },
];

/**
 * Normalises a single tech stack name.
 * 1. Checks regex aliases (versioned / prefixed forms).
 * 2. Checks exact canonical alias map (case-insensitive).
 * 3. Falls back to Title Case.
 */
export function normalizeTech(name: string): string {
  if (!name || typeof name !== 'string') return '';
  const trimmed = name.trim();
  if (!trimmed) return '';

  // 1. Regex aliases (handles "React 18", "TailwindCSS Backend: …", etc.)
  for (const { pattern, canonical } of TECH_REGEX_ALIASES) {
    if (pattern.test(trimmed)) return canonical;
  }

  // 2. Exact alias map (case-insensitive key lookup)
  const key = trimmed.toLowerCase();
  if (TECH_ALIASES[key]) return TECH_ALIASES[key];

  // 3. Title Case fallback
  return trimmed
    .split(/\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
