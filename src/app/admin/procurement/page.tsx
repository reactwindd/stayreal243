import Link from "next/link";
import { getFactoryProcurementData } from "@/lib/admin-queries";
import { formatCost } from "@/lib/format";
import { ProcurementTable } from "@/components/admin/ProcurementTable";

export const dynamic = "force-dynamic";

export default async function AdminProcurementPage({
  searchParams,
}: {
  searchParams: Promise<{ includePending?: string }>;
}) {
  const params = await searchParams;
  const includePending = params.includePending === "1";
  const { groups, costToOrderByCurrency } =
    await getFactoryProcurementData(includePending);

  const totalToOrder = groups.reduce((sum, g) => sum + g.toOrderQty, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Factory Order List (JIT)
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Aggregated items to order from China (RMB) and Korea (KRW)
            factories.
          </p>
        </div>

        <Link
          href={
            includePending
              ? "/admin/procurement"
              : "/admin/procurement?includePending=1"
          }
          className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          {includePending
            ? "Showing Approved + Pending (Switch to Approved Only)"
            : "Include Pending Orders"}
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-zinc-500">
            Total Pieces to Order
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            {totalToOrder} pcs
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:col-span-2">
          <p className="text-xs font-medium text-zinc-500">
            Estimated Factory Cost Remaining (by Currency)
          </p>
          <div className="mt-2 flex flex-wrap gap-4">
            {costToOrderByCurrency.length === 0 ? (
              <p className="text-lg font-semibold text-zinc-400">
                All caught up
              </p>
            ) : (
              costToOrderByCurrency.map((item) => (
                <p
                  key={item.currency}
                  className="text-xl font-bold text-zinc-900"
                >
                  {formatCost(item.cents, item.currency)}
                </p>
              ))
            )}
          </div>
        </div>
      </div>

      <ProcurementTable groups={groups} />
    </div>
  );
}
