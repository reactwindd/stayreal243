import { getAdminCategories } from "@/lib/admin-queries";
import { CategoriesManager } from "@/components/admin/CategoriesManager";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const categories = await getAdminCategories();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Categories
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Organize jewelry categories for reporting and your upcoming public
          storefront.
        </p>
      </div>
      <CategoriesManager categories={categories} />
    </div>
  );
}
