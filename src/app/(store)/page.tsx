import { StoreCatalogClient } from "@/components/store/StoreCatalogClient";
import { getPublicCatalogData } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

export default async function StoreHomePage() {
  const data = await getPublicCatalogData();

  return (
    <StoreCatalogClient
      store={data.store}
      categories={data.categories}
      products={data.products}
    />
  );
}
