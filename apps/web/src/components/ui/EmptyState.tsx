import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'border-border-default flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center',
        className,
      )}
    >
      {Icon && (
        <div
          className="bg-surface-muted mb-4 flex h-12 w-12 items-center justify-center rounded-full"
          aria-hidden="true"
        >
          <Icon className="text-text-muted h-6 w-6" />
        </div>
      )}
      <h3 className="text-text-primary mb-1 text-sm font-semibold">{title}</h3>
      {description && <p className="text-text-secondary mb-5 max-w-xs text-sm">{description}</p>}
      {action}
    </div>
  )
}
