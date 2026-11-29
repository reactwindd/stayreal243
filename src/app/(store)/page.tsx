import { StoreCatalogClient } from "@/components/store/StoreCatalogClient";
import { getPublicCatalogData, type PublicProduct } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

function pickRandomFeatured(
  products: PublicProduct[],
  count = 5
): PublicProduct[] {
  const withPhotos = products.filter((p) => p.gallery.length > 0);
  const pool = [...withPhotos];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export default async function StoreHomePage() {
  const data = await getPublicCatalogData();
  const featuredProducts = pickRandomFeatured(data.products, 5);

  return (
    <StoreCatalogClient
      store={data.store}
      categories={data.categories}
      products={data.products}
      featuredProducts={featuredProducts}
    />
  );
}
