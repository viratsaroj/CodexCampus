/**
 * Stack detection — maps GitHub repository language percentages to tech-stack pill labels.
 *
 * GitHub's Languages API returns: { TypeScript: 45123, JavaScript: 12345, ... }
 * This utility maps those to normalized labels used in the UI.
 */

/** Map of GitHub language names → canonical CodexCampus stack pill labels */
const LANGUAGE_MAP: Record<string, string> = {
  TypeScript: 'TypeScript',
  JavaScript: 'JavaScript',
  Python: 'Python',
  Rust: 'Rust',
  Go: 'Go',
  Java: 'Java',
  'C#': 'C#',
  'C++': 'C++',
  C: 'C',
  Ruby: 'Ruby',
  PHP: 'PHP',
  Swift: 'Swift',
  Kotlin: 'Kotlin',
  Dart: 'Dart',
  Elixir: 'Elixir',
  Haskell: 'Haskell',
  Scala: 'Scala',
  R: 'R',
  MATLAB: 'MATLAB',
  Shell: 'Shell',
  'Jupyter Notebook': 'Jupyter',
  HTML: 'HTML',
  CSS: 'CSS',
  SCSS: 'SCSS',
  Vue: 'Vue',
  Svelte: 'Svelte',
  Astro: 'Astro',
  MDX: 'MDX',
}

/** Frameworks inferred from package.json / README keywords in repo topics (from GitHub topics API) */
const TOPIC_MAP: Record<string, string> = {
  react: 'React',
  nextjs: 'Next.js',
  'next-js': 'Next.js',
  vuejs: 'Vue',
  nuxtjs: 'Nuxt',
  angular: 'Angular',
  svelte: 'Svelte',
  sveltekit: 'SvelteKit',
  astro: 'Astro',
  express: 'Express',
  fastapi: 'FastAPI',
  django: 'Django',
  flask: 'Flask',
  rails: 'Ruby on Rails',
  laravel: 'Laravel',
  nestjs: 'NestJS',
  graphql: 'GraphQL',
  postgresql: 'PostgreSQL',
  postgres: 'PostgreSQL',
  mongodb: 'MongoDB',
  redis: 'Redis',
  supabase: 'Supabase',
  firebase: 'Firebase',
  tailwindcss: 'Tailwind CSS',
  tailwind: 'Tailwind CSS',
  docker: 'Docker',
  kubernetes: 'Kubernetes',
  tensorflow: 'TensorFlow',
  pytorch: 'PyTorch',
  'machine-learning': 'Machine Learning',
  'deep-learning': 'Deep Learning',
}

/**
 * Converts a GitHub languages map (language → byte count) + repo topics
 * into a deduplicated list of tech-stack pill labels.
 *
 * @param languagesMap - GitHub API Languages response: { TypeScript: 45123, ... }
 * @param topics - GitHub repo topics array: ['react', 'nextjs', 'postgresql']
 * @param maxStacks - Maximum number of stacks to return (default 10)
 */
export function detectTechStack(
  languagesMap: Record<string, number>,
  topics: string[] = [],
  maxStacks = 10,
): string[] {
  const result = new Set<string>()

  // Add languages (sorted by byte count — most dominant first)
  const sortedLangs = Object.entries(languagesMap).sort(([, a], [, b]) => b - a)
  for (const [lang] of sortedLangs) {
    const mapped = LANGUAGE_MAP[lang]
    if (mapped) result.add(mapped)
  }

  // Add frameworks from topics
  for (const topic of topics) {
    const mapped = TOPIC_MAP[topic.toLowerCase()]
    if (mapped && !result.has(mapped)) result.add(mapped)
  }

  return [...result].slice(0, maxStacks)
}

/**
 * Calculates the percentage of commits authored by a specific GitHub user.
 *
 * @param commits - Array of GitHub commit objects from the Commits API
 * @param githubUserId - Numeric GitHub user ID of the signed-in user
 */
export function calculateAuthorshipPercentage(
  commits: Array<{ author?: { id?: number } | null }>,
  githubUserId: number,
): number {
  if (commits.length === 0) return 0
  const authored = commits.filter((c) => c.author?.id === githubUserId).length
  return Math.round((authored / commits.length) * 10000) / 100 // 2 decimal places
}
