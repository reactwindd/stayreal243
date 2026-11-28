import { getAdminCategories } from "@/lib/admin-queries";
import { CategoriesManager } from "@/components/admin/CategoriesManager";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const categories = await getAdminCategories();
  return <CategoriesManager categories={categories} />;
}
