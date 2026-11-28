import { getAdminOverviewData, getAdminProducts } from "@/lib/admin-queries";
import { ManualOrderForm } from "@/components/admin/ManualOrderForm";
import { OrdersWorkspace } from "@/components/admin/OrdersWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const [{ orders }, products] = await Promise.all([
    getAdminOverviewData(),
    getAdminProducts(),
  ]);

  return (
    <div className="space-y-6">
      <ManualOrderForm products={products} />
      <OrdersWorkspace orders={orders} />
    </div>
  );
}
