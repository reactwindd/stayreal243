import { ImageResponse } from "next/og";
import { getPublicStoreInfo } from "@/lib/store-queries";

export const dynamic = "force-dynamic";
export const alt = "Fine Moissanite & 925 Silver Jewelry";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage() {
  let rawBrand = "stayreal243";
  try {
    const store = await getPublicStoreInfo();
    if (store.brandName.trim()) {
      rawBrand = store.brandName.trim();
    }
  } catch {
    // Fallback cleanly if DB is unavailable during static inspection
  }

  // Satori's bundled font renders ASCII cleanly without CJK font files
  const asciiBrand = rawBrand.replace(/[^\x20-\x7E]/g, "").trim();
  const displayBrand = asciiBrand || "stayreal243";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f8f7f4",
          color: "#18181b",
          padding: "72px 84px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "14px",
              backgroundColor: "#18181b",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "26px",
              fontWeight: 700,
            }}
          >
            S
          </div>
          <div
            style={{
              fontSize: "24px",
              fontWeight: 600,
              color: "#52525b",
              letterSpacing: "0.04em",
            }}
          >
            MADE-TO-ORDER JEWELRY
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "76px",
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
              color: "#18181b",
            }}
          >
            {displayBrand}
          </div>
          <div
            style={{
              fontSize: "32px",
              color: "#52525b",
              lineHeight: 1.4,
            }}
          >
            Curated Moissanite &amp; 925 Silver Jewelry
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #e4e4e7",
            paddingTop: "28px",
            fontSize: "22px",
            color: "#71717a",
          }}
        >
          <span>West Malaysia Free Shipping</span>
          <span>MYR · Crafted to Order</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
