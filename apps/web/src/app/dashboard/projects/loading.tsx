import { Skeleton } from '@/components/ui/Skeleton'

export default function DashboardProjectsLoading() {
  return (
    <div className="px-6 py-8 md:px-8 md:py-10">
      <Skeleton className="mb-2 h-7 w-48" />
      <Skeleton className="mb-8 h-4 w-72" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-44 w-full rounded-xl" />
        ))}
      </div>
    </div>
  )
}
