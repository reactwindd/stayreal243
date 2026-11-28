import {
  FilterBarSkeleton,
  PageHeaderSkeleton,
  Skeleton,
} from "@/components/admin/SkeletonPrimitives";

export default function AdminProcurementLoading() {
  return (
    <div className="space-y-5">
      <PageHeaderSkeleton withButton={false} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="flex min-h-[88px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-5">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-7 w-16" />
        </div>
        <div className="flex min-h-[88px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:col-span-2 sm:p-5">
          <Skeleton className="h-3.5 w-32" />
          <div className="flex gap-4">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-7 w-24" />
          </div>
        </div>
      </div>

      <FilterBarSkeleton cols={3} withPills />

      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <div className="flex items-center justify-between border-t border-zinc-100 pt-2.5">
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-8 w-24 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
