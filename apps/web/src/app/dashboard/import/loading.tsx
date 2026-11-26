import { Skeleton } from '@/components/ui/Skeleton'

export default function DashboardImportLoading() {
  return (
    <div className="px-6 py-8 md:px-8 md:py-10">
      <Skeleton className="mb-2 h-7 w-56" />
      <Skeleton className="mb-8 h-4 w-96" />
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    </div>
  )
}
