import Link from "next/link";
import { Factory, PackageCheck, Receipt, Wallet } from "lucide-react";
import { getAdminOverviewData } from "@/lib/admin-queries";
import { formatMYR } from "@/lib/format";
import { MESSAGES } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { OrdersWorkspace } from "@/components/admin/OrdersWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [{ kpis, orders }, locale] = await Promise.all([
    getAdminOverviewData(),
    getServerLocale(),
  ]);
  const t = MESSAGES[locale].overview;

  const kpiCards = [
    {
      label: t.kpiPending,
      value: String(kpis.pendingApprovals),
      icon: Receipt,
      tone: "text-amber-700 bg-amber-50",
    },
    {
      label: t.kpiToShip,
      value: String(kpis.ordersToShip),
      icon: PackageCheck,
      tone: "text-emerald-700 bg-emerald-50",
    },
    {
      label: t.kpiRevenue,
      value: formatMYR(kpis.totalRevenueCents),
      icon: Wallet,
      tone: "text-zinc-900 bg-zinc-100",
    },
    {
      label: t.kpiFactory,
      value: `${kpis.itemsToOrderFactory} ${t.pcs}`,
      icon: Factory,
      tone: "text-sky-700 bg-sky-50",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{t.subtitle}</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/procurement"
            className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {t.factoryListBtn}
          </Link>
          <Link
            href="/admin/orders"
            className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            {t.newOrderBtn}
          </Link>
        </div>
      </div>

      {/* Hick's Law: Strictly 4 high-signal KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-zinc-500">
                  {card.label}
                </p>
                <span className={`rounded-lg p-2 ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-zinc-900">
                {card.value}
              </p>
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-zinc-900">
          {t.recentOrders}
        </h2>
        <OrdersWorkspace orders={orders} />
      </section>
    </div>
  );
}
