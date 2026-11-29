import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { AdminUnauthorizedError, requireAdmin } from "@/lib/admin-guard";
import {
  ALLOWED_PRODUCT_IMAGE_MIMES,
  getReceiptPresignedUrl,
  isR2Configured,
  MAX_PRESIGNED_EXPIRY_SECONDS,
  MAX_RECEIPT_BYTES,
  uploadProductPhoto,
} from "@/lib/r2";

const PRODUCT_PHOTO_KEY_RE = /^products\/[a-f0-9-]+\.(jpg|png|webp)$/i;

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const key = searchParams.get("key") ?? "";

    if (!PRODUCT_PHOTO_KEY_RE.test(key)) {
      return NextResponse.json({ error: "Invalid photo key." }, { status: 400 });
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "Cloudflare R2 is not configured." },
        { status: 503 }
      );
    }

    const signedUrl = await getReceiptPresignedUrl(
      key,
      MAX_PRESIGNED_EXPIRY_SECONDS
    );
    return NextResponse.redirect(signedUrl);
  } catch (error) {
    if (error instanceof AdminUnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Unable to load product photo." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const formData = await req.formData();
    const file = formData.get("file");
    const productId = String(formData.get("productId") ?? "").trim();
    const field = String(formData.get("field") ?? "variant").trim();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required." },
        { status: 400 }
      );
    }

    if (
      !ALLOWED_PRODUCT_IMAGE_MIMES.includes(
        file.type as (typeof ALLOWED_PRODUCT_IMAGE_MIMES)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Only JPG, PNG, and WEBP images are allowed." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
      return NextResponse.json(
        { error: "Image must be under 5MB." },
        { status: 400 }
      );
    }

    if (field !== "cover" && field !== "variant") {
      return NextResponse.json(
        { error: "Invalid photo field." },
        { status: 400 }
      );
    }

    const db = getDb();
    if (productId) {
      const [existingProduct] = await db
        .select({ id: products.id })
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      if (!existingProduct) {
        return NextResponse.json(
          { error: "Product not found." },
          { status: 404 }
        );
      }
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const key = await uploadProductPhoto({
      mimeType: file.type,
      body: bytes,
    });

    if (productId) {
      await db
        .update(products)
        .set(
          field === "cover"
            ? { coverPhotoKey: key, updatedAt: new Date() }
            : { photoKey: key, updatedAt: new Date() }
        )
        .where(eq(products.id, productId));
    }

    return NextResponse.json({ ok: true, key });
  } catch (error) {
    if (error instanceof AdminUnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    const message =
      error instanceof Error ? error.message : "Failed to upload product photo.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
