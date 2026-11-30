import { headers } from "next/headers";

const SAFE_HOST_RE = /^[a-z0-9.-]+(:\d+)?$/i;

/**
 * Resolves the active site origin URL for metadataBase, Open Graph tags,
 * sitemap.xml, and robots.txt. Prefers the incoming request host so live
 * .vercel.app URLs and future custom domains work even if an old/placeholder
 * NEXT_PUBLIC_SITE_URL env var exists.
 */
export async function getSiteOrigin(): Promise<string> {
  try {
    const hdrs = await headers();
    const rawHost = (hdrs.get("x-forwarded-host") || hdrs.get("host") || "")
      .split(",")[0]
      .trim();

    if (rawHost && SAFE_HOST_RE.test(rawHost)) {
      const rawProto = (hdrs.get("x-forwarded-proto") || "")
        .split(",")[0]
        .trim()
        .toLowerCase();
      const proto =
        rawProto === "http" || rawProto === "https"
          ? rawProto
          : rawHost.startsWith("localhost") || rawHost.startsWith("127.0.0.1")
            ? "http"
            : "https";
      return `${proto}://${rawHost}`;
    }
  } catch {
    // Fallback when called outside a request lifecycle (e.g. build-time static)
  }

  const configured =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    process.env.NEXT_PUBLIC_SITE_URL;

  if (configured) {
    const clean = configured.trim().replace(/\/+$/, "");
    if (clean.startsWith("http://") || clean.startsWith("https://")) {
      return clean;
    }
    return `https://${clean}`;
  }

  return "http://localhost:3000";
}

export async function getMetadataBaseUrl(): Promise<URL> {
  return new URL(await getSiteOrigin());
}
