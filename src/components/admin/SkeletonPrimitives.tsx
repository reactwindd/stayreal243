export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-zinc-200/80 ${className}`}
    />
  );
}

export function PageHeaderSkeleton({ withButton = true }: { withButton?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Skeleton className="h-7 w-40 sm:h-8 sm:w-52" />
      {withButton && <Skeleton className="h-10 w-28 rounded-xl sm:w-36" />}
    </div>
  );
}

export function FilterBarSkeleton({
  cols = 3,
  withPills = false,
}: {
  cols?: 1 | 3;
  withPills?: boolean;
}) {
  return (
    <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-4">
      <div
        className={`grid grid-cols-1 gap-2.5 ${
          cols === 3 ? "sm:grid-cols-3" : ""
        }`}
      >
        <Skeleton className={`h-10 ${cols === 1 ? "max-w-md" : ""}`} />
        {cols === 3 && (
          <>
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </>
        )}
      </div>
      {withPills && (
        <div className="flex gap-2 overflow-hidden">
          <Skeleton className="h-8 w-20 shrink-0" />
          <Skeleton className="h-8 w-24 shrink-0" />
          <Skeleton className="h-8 w-24 shrink-0" />
          <Skeleton className="h-8 w-20 shrink-0" />
        </div>
      )}
    </div>
  );
}

export function OrdersListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <div className="flex items-center justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
            <div className="space-y-1.5 text-right">
              <Skeleton className="ml-auto h-4 w-20" />
              <Skeleton className="ml-auto h-3 w-14" />
            </div>
          </div>
          <Skeleton className="h-10 w-full rounded-xl md:hidden" />
        </div>
      ))}
    </div>
  );
}
