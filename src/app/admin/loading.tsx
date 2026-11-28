import {
  FilterBarSkeleton,
  OrdersListSkeleton,
  PageHeaderSkeleton,
  Skeleton,
} from "@/components/admin/SkeletonPrimitives";

export default function AdminOverviewLoading() {
  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeaderSkeleton />

      {/* 2x2 KPI grid on mobile, 4-col on desktop */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex min-h-[96px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-7 rounded-lg" />
            </div>
            <Skeleton className="mt-2 h-7 w-24 sm:h-8" />
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <Skeleton className="h-5 w-32" />
        <FilterBarSkeleton cols={3} withPills />
        <OrdersListSkeleton count={4} />
      </section>
    </div>
  );
}
