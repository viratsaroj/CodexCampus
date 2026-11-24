/**
 * Rubric scorer for Comprehension Logs.
 *
 * Scores a log 0–100 based on completeness and depth of each field.
 * A score ≥ 80 qualifies the log for a Level 5 AI Comprehender badge.
 *
 * Scoring breakdown:
 * - title:               5 pts (must be non-empty)
 * - bugDescription:     15 pts (min 50 chars)
 * - initialHypothesis:  15 pts (min 50 chars)
 * - promptTrail:        25 pts (≥1 prompt+response pair, more = more pts)
 * - rootCause:          30 pts (min 100 chars — most important field)
 * - commitHash:         10 pts (must be a valid git hash)
 */

export interface LogRubricInput {
  title: string
  bugDescription: string
  initialHypothesis: string
  promptTrail: Array<{ prompt: string; response: string }>
  rootCause: string
  commitHash: string | null
}

export interface RubricResult {
  score: number
  breakdown: {
    title: number
    bugDescription: number
    initialHypothesis: number
    promptTrail: number
    rootCause: number
    commitHash: number
  }
  passesThreshold: boolean // score >= 80
}

const COMMIT_HASH_REGEX = /^[0-9a-f]{7,40}$/i

export function scoreRubric(log: LogRubricInput): RubricResult {
  const breakdown = {
    title: 0,
    bugDescription: 0,
    initialHypothesis: 0,
    promptTrail: 0,
    rootCause: 0,
    commitHash: 0,
  }

  // Title: 5 pts
  if (log.title.trim().length >= 5) breakdown.title = 5

  // Bug description: 15 pts
  const bugLen = log.bugDescription.trim().length
  if (bugLen >= 200) breakdown.bugDescription = 15
  else if (bugLen >= 100) breakdown.bugDescription = 10
  else if (bugLen >= 50) breakdown.bugDescription = 5

  // Initial hypothesis: 15 pts
  const hypLen = log.initialHypothesis.trim().length
  if (hypLen >= 200) breakdown.initialHypothesis = 15
  else if (hypLen >= 100) breakdown.initialHypothesis = 10
  else if (hypLen >= 50) breakdown.initialHypothesis = 5

  // Prompt trail: 25 pts (more prompts = higher score, up to 5)
  const validPairs = log.promptTrail.filter(
    (p) => p.prompt.trim().length >= 20 && p.response.trim().length >= 20,
  )
  if (validPairs.length >= 5) breakdown.promptTrail = 25
  else if (validPairs.length >= 3) breakdown.promptTrail = 20
  else if (validPairs.length >= 2) breakdown.promptTrail = 15
  else if (validPairs.length >= 1) breakdown.promptTrail = 8

  // Root cause: 30 pts (most important)
  const rootLen = log.rootCause.trim().length
  if (rootLen >= 400) breakdown.rootCause = 30
  else if (rootLen >= 200) breakdown.rootCause = 22
  else if (rootLen >= 100) breakdown.rootCause = 15
  else if (rootLen >= 50) breakdown.rootCause = 8

  // Commit hash: 10 pts
  if (log.commitHash && COMMIT_HASH_REGEX.test(log.commitHash)) {
    breakdown.commitHash = 10
  }

  const score = Object.values(breakdown).reduce((sum, v) => sum + v, 0)

  return {
    score,
    breakdown,
    passesThreshold: score >= 80,
  }
}
