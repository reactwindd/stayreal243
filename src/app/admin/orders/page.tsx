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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Orders
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Inspect receipts, approve payments, and manage Malaysia shipping
          (West MY Free · East MY +RM 7).
        </p>
      </div>

      <ManualOrderForm products={products} />
      <OrdersWorkspace orders={orders} />
    </div>
  );
}
