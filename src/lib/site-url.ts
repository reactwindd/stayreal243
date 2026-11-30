import { headers } from "next/headers";

/**
 * Resolves the canonical origin URL for metadataBase, Open Graph tags,
 * sitemap.xml, and robots.txt. Works automatically on Vercel preview/production
 * deployments even before a custom domain is configured.
 */
export async function getSiteOrigin(): Promise<string> {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL;

  if (configured) {
    const clean = configured.trim().replace(/\/+$/, "");
    if (clean.startsWith("http://") || clean.startsWith("https://")) {
      return clean;
    }
    return `https://${clean}`;
  }

  try {
    const hdrs = await headers();
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host");
    if (host) {
      const proto =
        hdrs.get("x-forwarded-proto") ||
        (host.startsWith("localhost") || host.startsWith("127.0.0.1")
          ? "http"
          : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // Fallback when called outside a request lifecycle (e.g. build-time static)
  }

  return "http://localhost:3000";
}

export async function getMetadataBaseUrl(): Promise<URL> {
  return new URL(await getSiteOrigin());
}
