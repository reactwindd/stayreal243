import { getAdminOverviewData, getAdminProducts } from "@/lib/admin-queries";
import { MESSAGES } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { ManualOrderForm } from "@/components/admin/ManualOrderForm";
import { OrdersWorkspace } from "@/components/admin/OrdersWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const [{ orders }, products, locale] = await Promise.all([
    getAdminOverviewData(),
    getAdminProducts(),
    getServerLocale(),
  ]);
  const t = MESSAGES[locale].orders;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          {t.title}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">{t.subtitle}</p>
      </div>

      <ManualOrderForm products={products} />
      <OrdersWorkspace orders={orders} />
    </div>
  );
}
