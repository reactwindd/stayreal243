import { NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { enforceRateLimit } from "@/lib/rate-limit";

const requestSchema = z.object({
  productIds: z.array(z.string().trim().min(1).max(120)).max(50),
});

export async function POST(req: Request) {
  const limited = await enforceRateLimit(req, {
    prefix: "cart-sync",
    limit: 45,
    windowMs: 60_000,
  });
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = requestSchema.parse(body);

    if (parsed.productIds.length === 0) {
      return NextResponse.json({ items: {} });
    }

    const db = getDb();
    const rows = await db
      .select({
        id: products.id,
        name: products.name,
        spec: products.spec,
        active: products.active,
        priceCents: products.priceCents,
        caratOptions: products.caratOptions,
        photoKey: products.photoKey,
        coverPhotoKey: products.coverPhotoKey,
      })
      .from(products)
      .where(inArray(products.id, parsed.productIds));

    const items: Record<
      string,
      {
        id: string;
        active: boolean;
        name?: string;
        spec?: string;
        priceCents?: number;
        caratOptions?: Array<{ label: string; priceCents: number }> | null;
        photoKey?: string | null;
      }
    > = {};

    for (const row of rows) {
      if (!row.active) {
        items[row.id] = { id: row.id, active: false };
        continue;
      }
      items[row.id] = {
        id: row.id,
        active: true,
        name: row.name,
        spec: row.spec,
        priceCents: row.priceCents,
        caratOptions: row.caratOptions
          ? row.caratOptions.map((c) => ({
              label: c.label,
              priceCents: c.priceCents,
            }))
          : null,
        photoKey: row.photoKey ?? row.coverPhotoKey ?? null,
      };
    }

    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid cart sync request." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Unable to sync cart items." },
      { status: 500 }
    );
  }
}
