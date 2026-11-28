import { getAdminProducts } from "@/lib/admin-queries";
import { ProductsManager } from "@/components/admin/ProductsManager";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const products = await getAdminProducts();
  return <ProductsManager products={products} />;
}
