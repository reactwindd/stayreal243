import {
  FilterBarSkeleton,
  OrdersListSkeleton,
  PageHeaderSkeleton,
} from "@/components/admin/SkeletonPrimitives";

export default function AdminOrdersLoading() {
  return (
    <div className="space-y-5">
      <PageHeaderSkeleton />
      <FilterBarSkeleton cols={3} withPills />
      <OrdersListSkeleton count={5} />
    </div>
  );
}
