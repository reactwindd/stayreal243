import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { AdminUnauthorizedError, requireAdmin } from "@/lib/admin-guard";
import {
  getReceiptPresignedUrl,
  isR2Configured,
  MAX_PRESIGNED_EXPIRY_SECONDS,
} from "@/lib/r2";

export async function GET(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    await requireAdmin();
    const { orderId } = await context.params;
    const db = getDb();
    const rows = await db.select().from(orders).where(eq(orders.id, orderId));
    const order = rows[0];

    if (!order || !order.receiptKey) {
      return NextResponse.json(
        { error: "Receipt not found for this order." },
        { status: 404 }
      );
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "Cloudflare R2 storage is not configured." },
        { status: 503 }
      );
    }

    const url = await getReceiptPresignedUrl(
      order.receiptKey,
      MAX_PRESIGNED_EXPIRY_SECONDS
    );

    return NextResponse.json({
      url,
      mime: order.receiptMime,
      name: order.receiptName,
      expiresInSeconds: MAX_PRESIGNED_EXPIRY_SECONDS,
    });
  } catch (error) {
    if (error instanceof AdminUnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Unable to generate pre-signed receipt URL." },
      { status: 500 }
    );
  }
}
