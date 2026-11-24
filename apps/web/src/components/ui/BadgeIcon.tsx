import { cn } from '@/lib/utils'
import { getBadgeTier, type BadgeTier } from '@/constants/badges'

interface BadgeIconProps {
  tier: number
  size?: 'sm' | 'md' | 'lg'
  showLabel?: boolean
  className?: string
}

const SIZE_CLASSES = {
  sm: 'h-5 w-5 text-[10px]',
  md: 'h-7 w-7 text-xs',
  lg: 'h-10 w-10 text-sm',
} as const

/** Tier number → Roman numeral for compact display */
const TIER_LABELS: Record<BadgeTier, string> = {
  0: '○',
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
}

export function BadgeIcon({ tier, size = 'md', showLabel = false, className }: BadgeIconProps) {
  const badge = getBadgeTier(tier)
  const sizeClass = SIZE_CLASSES[size]

  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={`${badge.label} — ${badge.description}`}
    >
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-full font-bold ring-1 ring-inset',
          sizeClass,
          className,
        )}
        style={{
          backgroundColor: badge.bgColor,
          color: badge.textColor,
          border: `1.5px solid ${badge.color}`,
        }}
        aria-label={`Verification level ${tier}: ${badge.label}`}
      >
        {TIER_LABELS[tier as BadgeTier] ?? tier}
      </span>
      {showLabel && <span className="text-text-secondary text-sm font-medium">{badge.label}</span>}
    </span>
  )
}

interface BadgeSummaryProps {
  tiers: number[]
  size?: 'sm' | 'md' | 'lg'
}

/** Renders all earned badge tiers for a profile */
export function BadgeSummary({ tiers, size = 'sm' }: BadgeSummaryProps) {
  if (tiers.length === 0) return null

  const uniqueSorted = [...new Set(tiers)].sort((a, b) => b - a)

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Verification badges earned">
      {uniqueSorted.map((tier) => (
        <BadgeIcon key={tier} tier={tier} size={size} />
      ))}
    </div>
  )
}
