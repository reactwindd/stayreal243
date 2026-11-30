import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/site-url";
import { getPublicCatalogData } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await getSiteOrigin();
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${origin}/`,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${origin}/terms`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${origin}/privacy`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  try {
    const catalog = await getPublicCatalogData();
    for (const product of catalog.products) {
      entries.push({
        url: `${origin}/product/${product.id}`,
        lastModified: new Date(product.latestUpdatedMs),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  } catch {
    // Fallback to static routes if DB is unreachable
  }

  return entries;
}
