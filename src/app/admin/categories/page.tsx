import { getAdminCategories } from "@/lib/admin-queries";
import { MESSAGES } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { CategoriesManager } from "@/components/admin/CategoriesManager";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const [categories, locale] = await Promise.all([
    getAdminCategories(),
    getServerLocale(),
  ]);
  const t = MESSAGES[locale].categories;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          {t.title}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">{t.subtitle}</p>
      </div>
      <CategoriesManager categories={categories} />
    </div>
  );
}
