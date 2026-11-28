import { getAdminProducts } from "@/lib/admin-queries";
import { ProductsManager } from "@/components/admin/ProductsManager";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const products = await getAdminProducts();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Products
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage jewelry SKUs, China (RMB) & Korea (KRW) factory costs, and MYR
          retail pricing. Stock is hidden (JIT ordering).
        </p>
      </div>
      <ProductsManager products={products} />
    </div>
  );
}
