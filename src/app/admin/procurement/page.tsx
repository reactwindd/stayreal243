import { getFactoryProcurementData } from "@/lib/admin-queries";
import { formatCost } from "@/lib/format";
import { MESSAGES } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { ProcurementTable } from "@/components/admin/ProcurementTable";

export const dynamic = "force-dynamic";

export default async function AdminProcurementPage({
  searchParams,
}: {
  searchParams: Promise<{ includePending?: string }>;
}) {
  const params = await searchParams;
  const includePending = params.includePending === "1";
  const [{ groups, costToOrderByCurrency }, locale] = await Promise.all([
    getFactoryProcurementData(includePending),
    getServerLocale(),
  ]);
  const t = MESSAGES[locale].procurement;
  const pcs = MESSAGES[locale].overview.pcs;

  const totalToOrder = groups.reduce((sum, g) => sum + g.toOrderQty, 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="admin-page-title min-w-0 truncate text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          {t.title}
        </h1>
      </div>

      {/* Compact 2-column summary on mobile, 3-col on desktop */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="flex min-h-[88px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-5">
          <p className="text-xs font-medium text-zinc-500">{t.totalPieces}</p>
          <p className="mt-2 text-xl font-bold text-zinc-900 sm:text-2xl">
            {totalToOrder} {pcs}
          </p>
        </div>
        <div className="flex min-h-[88px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:col-span-2 sm:p-5">
          <p className="text-xs font-medium text-zinc-500">{t.remainingCost}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {costToOrderByCurrency.length === 0 ? (
              <p className="text-base font-semibold text-zinc-400 sm:text-lg">
                {t.allCaughtUp}
              </p>
            ) : (
              costToOrderByCurrency.map((item) => (
                <p
                  key={item.currency}
                  className="text-lg font-bold text-zinc-900 sm:text-xl"
                >
                  {formatCost(item.cents, item.currency)}
                </p>
              ))
            )}
          </div>
        </div>
      </div>

      <ProcurementTable groups={groups} includePending={includePending} />
    </div>
  );
}
