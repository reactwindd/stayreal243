import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = await getSiteOrigin();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/product/", "/terms", "/privacy", "/api/products/"],
        disallow: ["/admin", "/admin/", "/api/", "/cart"],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
