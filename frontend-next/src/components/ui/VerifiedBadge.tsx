// ================================================================
// VerifiedBadge — Inline SVG verification tick badge
// Blue (#3b82f6): student with college email
// Gold (#f59e0b): faculty with department code
// ================================================================

interface VerifiedBadgeProps {
  type: 'blue' | 'gold';
  size?: number;
}

export function VerifiedBadge({ type, size = 14 }: VerifiedBadgeProps) {
  const color = type === 'gold' ? '#f59e0b' : '#3b82f6';
  const title = type === 'gold' ? 'Verified faculty member' : 'Verified college email';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label={title}
      style={{ display: 'inline', verticalAlign: 'middle', flexShrink: 0 }}
    >
      <title>{title}</title>
      <circle cx="8" cy="8" r="8" fill={color} />
      <polyline
        points="4.5,8.5 7,11 11.5,5.5"
        stroke="white"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
