import {
  PageHeaderSkeleton,
  Skeleton,
} from "@/components/admin/SkeletonPrimitives";

export default function AdminSettingsLoading() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton withButton={false} />

      <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <Skeleton className="h-5 w-48" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-24 sm:col-span-2" />
        </div>
        <div className="flex justify-end">
          <Skeleton className="h-10 w-32 rounded-xl" />
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-4 w-full max-w-lg" />
        <Skeleton className="h-10 w-44 rounded-xl" />
      </div>
    </div>
  );
}
