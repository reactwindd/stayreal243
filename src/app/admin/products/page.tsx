import { getAdminCategories, getAdminProducts } from "@/lib/admin-queries";
import { ProductsManager } from "@/components/admin/ProductsManager";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const [products, categories] = await Promise.all([
    getAdminProducts(),
    getAdminCategories(),
  ]);
  return <ProductsManager products={products} categories={categories} />;
}
