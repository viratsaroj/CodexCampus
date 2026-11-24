/**
 * CodexCampus Verification Badge Tiers — constants.
 * Shared between BadgeIcon, award logic, and public /verify page.
 */

export const BADGE_TIERS = [
  {
    tier: 0,
    label: 'Unverified',
    shortLabel: 'L0',
    description: 'Account created but no verification has been performed.',
    color: '#94a3b8', // slate-400
    bgColor: '#f1f5f9',
    textColor: '#475569',
  },
  {
    tier: 1,
    label: 'Account Verified',
    shortLabel: 'L1',
    description: 'Identity confirmed via GitHub or Google OAuth.',
    color: '#3b82f6', // blue-500
    bgColor: '#eff6ff',
    textColor: '#1d4ed8',
  },
  {
    tier: 2,
    label: 'Commit Verified',
    shortLabel: 'L2',
    description: 'GitHub Commits API confirms >15% authorship of the repository.',
    color: '#22c55e', // green-500
    bgColor: '#f0fdf4',
    textColor: '#15803d',
  },
  {
    tier: 3,
    label: 'Live URL Verified',
    shortLabel: 'L3',
    description: 'Project live URL returns HTTP 200 (meta-tag verified).',
    color: '#a855f7', // purple-500
    bgColor: '#faf5ff',
    textColor: '#7e22ce',
  },
  {
    tier: 4,
    label: 'Challenge Passed',
    shortLabel: 'L4',
    description: 'Passed a CodexCampus Comprehension Challenge with automated tests.',
    color: '#f97316', // orange-500
    bgColor: '#fff7ed',
    textColor: '#c2410c',
  },
  {
    tier: 5,
    label: 'AI Comprehender',
    shortLabel: 'L5',
    description: 'Published a Comprehension Log with a rubric score of 80 or above.',
    color: '#eab308', // yellow-500
    bgColor: '#fefce8',
    textColor: '#a16207',
  },
] as const

export type BadgeTier = (typeof BADGE_TIERS)[number]['tier']

export function getBadgeTier(tier: number): (typeof BADGE_TIERS)[number] {
  return BADGE_TIERS[Math.max(0, Math.min(5, tier)) as BadgeTier]
}
