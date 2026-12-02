import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { and, eq, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import {
  getReceiptPresignedUrl,
  isR2Configured,
  MAX_PRESIGNED_EXPIRY_SECONDS,
} from "@/lib/r2";

const PRODUCT_PHOTO_KEY_RE = /^products\/[a-f0-9-]+\.(jpg|png|webp)$/i;

export async function GET(req: Request) {
  const limited = await enforceRateLimit(req, {
    prefix: "product-photo",
    limit: 120,
    windowMs: 60_000,
  });
  if (limited) return limited;

  try {
    const { searchParams } = new URL(req.url);
    const key = searchParams.get("key") ?? "";

    if (!PRODUCT_PHOTO_KEY_RE.test(key)) {
      return NextResponse.json({ error: "Invalid photo key." }, { status: 400 });
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "Media storage is not configured." },
        { status: 503 }
      );
    }

    const db = getDb();
    const [activeOwner] = await db
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.active, true),
          or(
            eq(products.coverPhotoKey, key),
            eq(products.photoKey, key),
            sql`${products.coverPhotoKeys}::jsonb @> ${JSON.stringify([key])}::jsonb`
          )
        )
      )
      .limit(1);

    if (!activeOwner) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    const signedUrl = await getReceiptPresignedUrl(
      key,
      MAX_PRESIGNED_EXPIRY_SECONDS
    );
    const res = NextResponse.redirect(signedUrl);
    res.headers.set("Cache-Control", "public, max-age=300");
    return res;
  } catch {
    return NextResponse.json(
      { error: "Unable to load product photo." },
      { status: 500 }
    );
  }
}
