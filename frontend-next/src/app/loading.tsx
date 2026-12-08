// Loading skeleton — shown while any route is fetching
export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-[400px]" role="status" aria-label="Loading">
      <div className="space-y-4 w-full max-w-md">
        <div className="h-8 bg-slate-800 rounded-lg animate-pulse" />
        <div className="h-4 bg-slate-800/60 rounded animate-pulse w-3/4" />
        <div className="h-4 bg-slate-800/60 rounded animate-pulse w-1/2" />
      </div>
    </div>
  );
}
