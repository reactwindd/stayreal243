import Link from "next/link";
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{t.subtitle}</p>
        </div>

        <Link
          href={
            includePending
              ? "/admin/procurement"
              : "/admin/procurement?includePending=1"
          }
          className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          {includePending ? t.showingAll : t.includePending}
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-zinc-500">{t.totalPieces}</p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            {totalToOrder} {pcs}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:col-span-2">
          <p className="text-xs font-medium text-zinc-500">{t.remainingCost}</p>
          <div className="mt-2 flex flex-wrap gap-4">
            {costToOrderByCurrency.length === 0 ? (
              <p className="text-lg font-semibold text-zinc-400">
                {t.allCaughtUp}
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
