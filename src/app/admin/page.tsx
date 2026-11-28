import Link from "next/link";
import { Factory, PackageCheck, Receipt, Wallet } from "lucide-react";
import { getAdminOverviewData } from "@/lib/admin-queries";
import { formatMYR } from "@/lib/format";
import { MESSAGES } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { FadeSlideIn } from "@/components/admin/MotionPrimitives";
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{t.subtitle}</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:shrink-0">
          <Link
            href="/admin/procurement"
            className="inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {t.factoryListBtn}
          </Link>
          <Link
            href="/admin/orders"
            className="inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-zinc-900 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            {t.newOrderBtn}
          </Link>
        </div>
      </div>

      {/* Hick's Law: Strictly 4 high-signal KPIs (2x2 uniform grid on mobile, 4-col on desktop) */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <FadeSlideIn key={card.label} delay={idx * 0.04}>
              <div className="flex min-h-[96px] flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium leading-snug text-zinc-500">
                    {card.label}
                  </p>
                  <span
                    className={`shrink-0 rounded-lg p-1.5 sm:p-2 ${card.tone}`}
                  >
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </span>
                </div>
                <p className="mt-2 truncate text-lg font-bold tracking-tight text-zinc-900 sm:mt-3 sm:text-2xl">
                  {card.value}
                </p>
              </div>
            </FadeSlideIn>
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
