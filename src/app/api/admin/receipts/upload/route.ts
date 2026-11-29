import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, orders } from "@/db/schema";
import { AdminUnauthorizedError, requireAdmin } from "@/lib/admin-guard";
import {
  ALLOWED_RECEIPT_MIMES,
  MAX_RECEIPT_BYTES,
  uploadPrivateReceipt,
} from "@/lib/r2";

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const formData = await req.formData();
    const orderId = String(formData.get("orderId") ?? "").trim();
    const file = formData.get("file");

    if (!orderId || !(file instanceof File)) {
      return NextResponse.json(
        { error: "orderId and receipt file are required." },
        { status: 400 }
      );
    }

    if (
      !ALLOWED_RECEIPT_MIMES.includes(
        file.type as (typeof ALLOWED_RECEIPT_MIMES)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Only JPG, PNG, and PDF receipts are allowed." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
      return NextResponse.json(
        { error: "Receipt size must be between 1 byte and 5MB." },
        { status: 400 }
      );
    }

    const db = getDb();
    const [existingOrder] = await db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.id, orderId), isNull(orders.deletedAt)))
      .limit(1);

    if (!existingOrder) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const key = await uploadPrivateReceipt({
      orderId,
      fileName: file.name,
      mimeType: file.type,
      body: bytes,
    });

    await db.batch([
      db
        .update(orders)
        .set({
          receiptKey: key,
          receiptMime: file.type,
          receiptSize: file.size,
          receiptName: file.name,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId)),
      db.insert(auditLogs).values({
        orderId,
        action: "UPLOAD_RECEIPT",
        reviewedBy: admin.id,
        note: `Uploaded private receipt (${file.name}, ${file.size} bytes).`,
      }),
    ]);

    return NextResponse.json({ ok: true, key });
  } catch (error) {
    if (error instanceof AdminUnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    const message =
      error instanceof Error ? error.message : "Failed to upload receipt.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
