import {
  getAdminCustomers,
  getAdminOverviewData,
  getAdminProducts,
} from "@/lib/admin-queries";
import { ManualOrderForm } from "@/components/admin/ManualOrderForm";
import { OrdersWorkspace } from "@/components/admin/OrdersWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const [{ orders }, products, customers] = await Promise.all([
    getAdminOverviewData(),
    getAdminProducts(),
    getAdminCustomers(),
  ]);

  return (
    <div className="space-y-6">
      <ManualOrderForm products={products} customers={customers} />
      <OrdersWorkspace orders={orders} />
    </div>
  );
}
