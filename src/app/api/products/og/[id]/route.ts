import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { getR2ObjectBytes, isR2Configured } from "@/lib/r2";

const PRODUCT_PHOTO_KEY_RE = /^products\/[a-f0-9-]+\.(jpg|png|webp)$/i;

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const limited = await enforceRateLimit(req, {
    prefix: "product-og",
    limit: 120,
    windowMs: 60_000,
  });
  if (limited) return limited;

  try {
    const { id } = await context.params;
    if (!id || !isR2Configured()) {
      return new NextResponse(null, { status: 404 });
    }

    const db = getDb();
    const [row] = await db
      .select({
        name: products.name,
        coverPhotoKey: products.coverPhotoKey,
        coverPhotoKeys: products.coverPhotoKeys,
        photoKey: products.photoKey,
      })
      .from(products)
      .where(and(eq(products.id, id), eq(products.active, true)))
      .limit(1);

    if (!row) {
      return new NextResponse(null, { status: 404 });
    }

    let key =
      row.coverPhotoKeys?.[0] ?? row.coverPhotoKey ?? row.photoKey ?? null;

    if (!key) {
      const siblings = await db
        .select({
          coverPhotoKey: products.coverPhotoKey,
          coverPhotoKeys: products.coverPhotoKeys,
          photoKey: products.photoKey,
        })
        .from(products)
        .where(and(eq(products.name, row.name), eq(products.active, true)))
        .limit(10);

      for (const s of siblings) {
        const candidate = s.coverPhotoKeys?.[0] ?? s.coverPhotoKey ?? s.photoKey;
        if (candidate) {
          key = candidate;
          break;
        }
      }
    }

    if (!key || !PRODUCT_PHOTO_KEY_RE.test(key)) {
      return new NextResponse(null, { status: 404 });
    }

    const obj = await getR2ObjectBytes(key);
    if (!obj) {
      return new NextResponse(null, { status: 404 });
    }

    const headers = new Headers();
    headers.set("Content-Type", obj.contentType);
    headers.set("Cache-Control", "public, max-age=3600, s-maxage=3600");
    if (typeof obj.contentLength === "number") {
      headers.set("Content-Length", String(obj.contentLength));
    }

    const responseBody =
      obj.body instanceof Uint8Array
        ? new Uint8Array(obj.body).buffer
        : obj.body;

    return new NextResponse(responseBody, { status: 200, headers });
  } catch {
    return new NextResponse(null, { status: 500 });
  }
}
