import { getAdminProducts } from "@/lib/admin-queries";
import { MESSAGES } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { ProductsManager } from "@/components/admin/ProductsManager";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const [products, locale] = await Promise.all([
    getAdminProducts(),
    getServerLocale(),
  ]);
  const t = MESSAGES[locale].products;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          {t.title}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">{t.subtitle}</p>
      </div>
      <ProductsManager products={products} />
    </div>
  );
}
