import { cn } from '@/lib/utils'

interface SkeletonProps {
  className?: string
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn('animate-skeleton bg-surface-muted rounded-md', className)}
      aria-hidden="true"
    />
  )
}

export function SkeletonCard() {
  return (
    <div
      className="border-border-default rounded-xl border p-5"
      aria-label="Loading…"
      aria-busy="true"
    >
      <div className="flex items-start gap-3">
        <Skeleton className="h-10 w-10 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>
    </div>
  )
}

export function SkeletonProfileHeader() {
  return (
    <div className="flex items-start gap-6" aria-label="Loading profile…" aria-busy="true">
      <Skeleton className="h-20 w-20 rounded-full" />
      <div className="flex-1 space-y-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-full max-w-sm" />
        <Skeleton className="h-4 w-4/5 max-w-sm" />
      </div>
    </div>
  )
}
