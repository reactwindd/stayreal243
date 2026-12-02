"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { signOut } from "@/auth";
import { getDb } from "@/db";
import {
  auditLogs,
  authenticators,
  categories,
  customers,
  orderLines,
  orders,
  products,
  storeSettings,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/admin-guard";
import {
  normalizeInstagramHandle,
  normalizePhoneDigits,
  planCustomerMigrationFromOrders,
  resolveCustomerForOrder,
} from "@/lib/customer-matching";
import { todayMY, toCents } from "@/lib/format";
import {
  buildManualOrderBatchData,
  type CreateManualOrderInput,
  createManualOrderInputSchema,
} from "@/lib/manual-order";
import { isR2Configured, uploadPrivateReceipt } from "@/lib/r2";

export async function adminSignOutAction() {
  await signOut({ redirectTo: "/admin/login" });
}

const statusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "SHIPPED",
  "REJECTED",
  "CANCELLED",
]);

export async function reviewOrderStatusAction(input: {
  orderId: string;
  nextStatus: z.infer<typeof statusSchema>;
  note?: string;
  tracking?: string;
}) {
  const admin = await requireAdmin();
  const parsed = z
    .object({
      orderId: z.string().min(1),
      nextStatus: statusSchema,
      note: z.string().max(500).optional(),
      tracking: z.string().max(120).optional(),
    })
    .parse(input);

  const db = getDb();
  const existing = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, parsed.orderId), isNull(orders.deletedAt)));

  const current = existing[0];
  if (!current) {
    throw new Error("Order not found.");
  }

  const now = new Date();
  await db.batch([
    db
      .update(orders)
      .set({
        status: parsed.nextStatus,
        tracking:
          parsed.tracking !== undefined
            ? parsed.tracking.trim()
            : current.tracking,
        reviewedBy: admin.id,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(and(eq(orders.id, parsed.orderId), isNull(orders.deletedAt))),
    db.insert(auditLogs).values({
      orderId: parsed.orderId,
      action: `STATUS_${parsed.nextStatus}`,
      fromStatus: current.status,
      toStatus: parsed.nextStatus,
      reviewedBy: admin.id,
      reviewedAt: now,
      note: parsed.note?.trim() ?? "",
    }),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/procurement");
}

export async function softDeleteOrderAction(orderId: string) {
  const admin = await requireAdmin();
  const db = getDb();
  const now = new Date();

  const existing = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), isNull(orders.deletedAt)));
  if (!existing[0]) throw new Error("Order not found.");

  await db.batch([
    db
      .update(orders)
      .set({
        deletedAt: todayMY(),
        reviewedBy: admin.id,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(and(eq(orders.id, orderId), isNull(orders.deletedAt))),
    db.insert(auditLogs).values({
      orderId,
      action: "SOFT_DELETE_ORDER",
      fromStatus: existing[0].status,
      toStatus: existing[0].status,
      reviewedBy: admin.id,
      reviewedAt: now,
      note: "Moved to trash from admin inspection drawer.",
    }),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/procurement");
}

export async function updateProcurementBoughtAction(input: {
  lineId: string;
  bought: number;
}) {
  await requireAdmin();
  const parsed = z
    .object({
      lineId: z.string().min(1),
      bought: z.number().int().min(0).max(9999),
    })
    .parse(input);

  const db = getDb();
  const rows = await db
    .select()
    .from(orderLines)
    .where(eq(orderLines.id, parsed.lineId));
  const line = rows[0];
  if (!line) throw new Error("Order line not found.");

  const clamped = Math.min(parsed.bought, line.qty);
  await db
    .update(orderLines)
    .set({ bought: clamped })
    .where(eq(orderLines.id, parsed.lineId));

  revalidatePath("/admin");
  revalidatePath("/admin/procurement");
}

export async function updateProcurementBatchAction(
  updates: Array<{ lineId: string; bought: number }>
) {
  await requireAdmin();
  const parsed = z
    .array(
      z.object({
        lineId: z.string().min(1),
        bought: z.number().int().min(0).max(9999),
      })
    )
    .min(1)
    .max(200)
    .parse(updates);

  const db = getDb();
  const queries = parsed.map((u) =>
    db
      .update(orderLines)
      .set({
        bought: sql`LEAST(${u.bought}, ${orderLines.qty})`,
      })
      .where(eq(orderLines.id, u.lineId))
  );

  await db.batch([queries[0], ...queries.slice(1)]);

  revalidatePath("/admin");
  revalidatePath("/admin/procurement");
}

const productTypeSchema = z.enum(["STANDARD", "RING"]).default("STANDARD");

const caratOptionInputSchema = z.object({
  label: z.string().trim().max(60),
  costAmount: z.string().default("0"),
  priceMYR: z.string().default("0"),
});

function normalizeCaratOptions(
  isRing: boolean,
  options?: Array<z.infer<typeof caratOptionInputSchema>> | null
) {
  if (!isRing || !options || options.length === 0) return null;
  const cleaned = options
    .map((o) => ({
      label: o.label.trim(),
      costCents: toCents(o.costAmount || "0"),
      priceCents: toCents(o.priceMYR || "0"),
    }))
    .filter((o) => o.label.length > 0);
  return cleaned.length > 0 ? cleaned : null;
}

const variantInputSchema = z.object({
  spec: z.string().trim().max(160).default(""),
  caratSize: z.string().trim().max(60).default(""),
  caratOptions: z.array(caratOptionInputSchema).max(30).nullable().optional(),
  supplier: z.string().trim().max(160).default(""),
  costAmount: z.string(),
  costCurrency: z.string().trim().regex(/^[A-Z]{3}$/),
  priceMYR: z.string(),
  specNotes: z.string().max(1200).optional(),
  photoKey: z.string().max(255).nullable().optional(),
  sizeOptions: z.array(z.string().trim().min(1).max(40)).nullable().optional(),
  allowOtherSize: z.boolean().default(false),
  active: z.boolean().default(true),
});

const standaloneInputSchema = z.object({
  caratSize: z.string().trim().max(60).default(""),
  caratOptions: z.array(caratOptionInputSchema).max(30).nullable().optional(),
  supplier: z.string().trim().max(160).default(""),
  costAmount: z.string().default("0"),
  costCurrency: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/)
    .default("CNY"),
  priceMYR: z.string().default("0"),
  sizeOptions: z.array(z.string().trim().min(1).max(40)).nullable().optional(),
  allowOtherSize: z.boolean().default(false),
  active: z.boolean().default(true),
});

function normalizeGallery(
  coverPhotoKeys?: string[] | null,
  coverPhotoKey?: string | null
): { primary: string | null; gallery: string[] | null } {
  if (coverPhotoKeys !== undefined) {
    const clean = (coverPhotoKeys ?? []).filter(Boolean);
    return {
      primary: clean[0] ?? null,
      gallery: clean.length > 0 ? clean : null,
    };
  }
  if (coverPhotoKey !== undefined) {
    return {
      primary: coverPhotoKey ?? null,
      gallery: coverPhotoKey ? [coverPhotoKey] : null,
    };
  }
  return { primary: null, gallery: null };
}

async function ensureCategoryExists(db: ReturnType<typeof getDb>, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const slug = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/(^-|-$)/g, "");
  await db
    .insert(categories)
    .values({
      name: trimmed,
      slug: slug || crypto.randomUUID().slice(0, 8),
    })
    .onConflictDoNothing();
}

export async function createProductWithVariantsAction(input: {
  name: string;
  category: string;
  productType?: "STANDARD" | "RING";
  productNotes?: string;
  coverPhotoKey?: string | null;
  coverPhotoKeys?: string[] | null;
  variants?: Array<z.infer<typeof variantInputSchema>>;
  standalone?: z.infer<typeof standaloneInputSchema>;
}) {
  await requireAdmin();
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(160),
      category: z.string().trim().max(60),
      productType: productTypeSchema,
      productNotes: z.string().max(1200).optional(),
      coverPhotoKey: z.string().max(255).nullable().optional(),
      coverPhotoKeys: z.array(z.string().max(255)).max(12).nullable().optional(),
      variants: z.array(variantInputSchema).max(50).default([]),
      standalone: standaloneInputSchema.optional(),
    })
    .parse(input);

  const db = getDb();
  const [duplicateName] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.name, parsed.name))
    .limit(1);
  if (duplicateName) {
    throw new Error("A product with this name already exists.");
  }

  const now = new Date();
  await ensureCategoryExists(db, parsed.category);
  const { primary, gallery } = normalizeGallery(
    parsed.coverPhotoKeys,
    parsed.coverPhotoKey
  );
  if (!primary) {
    throw new Error("At least one parent product photo is required.");
  }
  const isRing = parsed.productType === "RING";

  if (parsed.variants.length > 0) {
    const variantRows = parsed.variants.map((v, idx) => {
      const carats = normalizeCaratOptions(isRing, v.caratOptions);
      const baseCost = carats
        ? carats[0].costCents
        : toCents(v.costAmount || "0");
      const basePrice = carats
        ? carats[0].priceCents
        : toCents(v.priceMYR || "0");
      const resolvedSpec =
        v.spec || (isRing ? v.caratSize || carats?.[0]?.label : "") || "Standard";
      return {
        name: parsed.name,
        spec: resolvedSpec,
        sortOrder: idx,
        productType: parsed.productType,
        caratSize: isRing && !carats ? v.caratSize : "",
        caratOptions: carats,
        supplier: v.supplier,
        category: parsed.category,
        salesCategory: parsed.category,
        productNotes: parsed.productNotes?.trim() ?? "",
        specNotes: v.specNotes?.trim() ?? "",
        costCents: baseCost,
        costCurrency: v.costCurrency,
        priceCents: basePrice,
        active: v.active,
        ringSizes:
          isRing && v.sizeOptions && v.sizeOptions.length > 0
            ? v.sizeOptions
            : null,
        ringOtherSize: isRing ? v.allowOtherSize : false,
        coverPhotoKey: primary,
        coverPhotoKeys: gallery,
        photoKey: v.photoKey ?? null,
        createdAt: now,
        updatedAt: now,
      };
    });
    await db.insert(products).values(variantRows);
  } else {
    const s = parsed.standalone;
    const carats = normalizeCaratOptions(isRing, s?.caratOptions);
    const baseCost = carats
      ? carats[0].costCents
      : toCents(s?.costAmount || "0");
    const basePrice = carats
      ? carats[0].priceCents
      : toCents(s?.priceMYR || "0");
    await db.insert(products).values({
      name: parsed.name,
      spec: "",
      productType: parsed.productType,
      caratSize: isRing && !carats ? s?.caratSize ?? "" : "",
      caratOptions: carats,
      supplier: s?.supplier ?? "",
      category: parsed.category,
      salesCategory: parsed.category,
      productNotes: parsed.productNotes?.trim() ?? "",
      specNotes: "",
      costCents: baseCost,
      costCurrency: s?.costCurrency ?? "CNY",
      priceCents: basePrice,
      active: s?.active ?? true,
      ringSizes:
        isRing && s?.sizeOptions && s.sizeOptions.length > 0
          ? s.sizeOptions
          : null,
      ringOtherSize: isRing ? s?.allowOtherSize ?? false : false,
      coverPhotoKey: primary,
      coverPhotoKeys: gallery,
      photoKey: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/orders");
}

export async function updateProductGroupMetaAction(input: {
  previousName: string;
  name: string;
  category: string;
  productType?: "STANDARD" | "RING";
  productNotes?: string;
  coverPhotoKey?: string | null;
  coverPhotoKeys?: string[] | null;
  standalone?: z.infer<typeof standaloneInputSchema> & { id: string };
}) {
  await requireAdmin();
  const parsed = z
    .object({
      previousName: z.string().trim().min(1).max(160),
      name: z.string().trim().min(1).max(160),
      category: z.string().trim().max(60),
      productType: productTypeSchema,
      productNotes: z.string().max(1200).optional(),
      coverPhotoKey: z.string().max(255).nullable().optional(),
      coverPhotoKeys: z.array(z.string().max(255)).max(12).nullable().optional(),
      standalone: standaloneInputSchema
        .extend({ id: z.string().min(1) })
        .optional(),
    })
    .parse(input);

  const db = getDb();
  if (parsed.name !== parsed.previousName) {
    const [collision] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.name, parsed.name))
      .limit(1);
    if (collision) {
      throw new Error("Another product already uses this name.");
    }
  }

  const now = new Date();
  await ensureCategoryExists(db, parsed.category);

  const hasPhotoUpdate =
    parsed.coverPhotoKeys !== undefined || parsed.coverPhotoKey !== undefined;
  const normalized = hasPhotoUpdate
    ? normalizeGallery(parsed.coverPhotoKeys, parsed.coverPhotoKey)
    : null;
  if (hasPhotoUpdate && !normalized?.primary) {
    throw new Error("At least one parent product photo is required.");
  }
  const isRing = parsed.productType === "RING";

  const groupUpdate = db
    .update(products)
    .set({
      name: parsed.name,
      category: parsed.category,
      salesCategory: parsed.category,
      productType: parsed.productType,
      productNotes: parsed.productNotes?.trim() ?? "",
      ...(normalized
        ? {
            coverPhotoKey: normalized.primary,
            coverPhotoKeys: normalized.gallery,
          }
        : {}),
      updatedAt: now,
    })
    .where(eq(products.name, parsed.previousName));

  if (parsed.standalone) {
    const s = parsed.standalone;
    const carats = normalizeCaratOptions(isRing, s.caratOptions);
    const baseCost = carats
      ? carats[0].costCents
      : toCents(s.costAmount || "0");
    const basePrice = carats
      ? carats[0].priceCents
      : toCents(s.priceMYR || "0");
    const standaloneUpdate = db
      .update(products)
      .set({
        caratSize: isRing && !carats ? s.caratSize : "",
        caratOptions: carats,
        supplier: s.supplier,
        costCents: baseCost,
        costCurrency: s.costCurrency,
        priceCents: basePrice,
        ringSizes:
          isRing && s.sizeOptions && s.sizeOptions.length > 0
            ? s.sizeOptions
            : null,
        ringOtherSize: isRing ? s.allowOtherSize : false,
        active: s.active,
        updatedAt: now,
      })
      .where(and(eq(products.id, s.id), eq(products.name, parsed.name)));

    await db.batch([groupUpdate, standaloneUpdate]);
  } else {
    await groupUpdate;
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/orders");
}

export async function upsertProductAction(input: {
  id?: string;
  name: string;
  spec: string;
  productType?: "STANDARD" | "RING";
  caratSize?: string;
  caratOptions?: Array<z.infer<typeof caratOptionInputSchema>> | null;
  supplier: string;
  category: string;
  salesCategory: string;
  costAmount: string;
  costCurrency: string;
  priceMYR: string;
  active: boolean;
  sizeOptions?: string[] | null;
  allowOtherSize: boolean;
  productNotes?: string;
  specNotes?: string;
  coverPhotoKey?: string | null;
  coverPhotoKeys?: string[] | null;
  photoKey?: string | null;
  promoteStandaloneSpec?: string;
}) {
  await requireAdmin();
  const parsed = z
    .object({
      id: z.string().optional(),
      name: z.string().trim().min(1).max(160),
      spec: z.string().trim().max(160),
      productType: productTypeSchema,
      caratSize: z.string().trim().max(60).default(""),
      caratOptions: z.array(caratOptionInputSchema).max(30).nullable().optional(),
      supplier: z.string().trim().max(160),
      category: z.string().trim().max(60),
      salesCategory: z.string().trim().max(60),
      costAmount: z.string(),
      costCurrency: z.string().trim().regex(/^[A-Z]{3}$/),
      priceMYR: z.string(),
      active: z.boolean(),
      sizeOptions: z
        .array(z.string().trim().min(1).max(40))
        .nullable()
        .optional(),
      allowOtherSize: z.boolean(),
      productNotes: z.string().max(1200).optional(),
      specNotes: z.string().max(1200).optional(),
      coverPhotoKey: z.string().max(255).nullable().optional(),
      coverPhotoKeys: z.array(z.string().max(255)).max(12).nullable().optional(),
      photoKey: z.string().max(255).nullable().optional(),
      promoteStandaloneSpec: z.string().trim().max(160).optional(),
    })
    .parse(input);

  const db = getDb();
  const now = new Date();
  await ensureCategoryExists(db, parsed.category);

  const isRing = parsed.productType === "RING";
  const carats = normalizeCaratOptions(isRing, parsed.caratOptions);
  const baseCost = carats
    ? carats[0].costCents
    : toCents(parsed.costAmount || "0");
  const basePrice = carats
    ? carats[0].priceCents
    : toCents(parsed.priceMYR || "0");
  const resolvedSpec =
    parsed.spec || (isRing ? parsed.caratSize || carats?.[0]?.label : "") || "";
  const hasPhotoUpdate =
    parsed.coverPhotoKeys !== undefined || parsed.coverPhotoKey !== undefined;
  const normalized = hasPhotoUpdate
    ? normalizeGallery(parsed.coverPhotoKeys, parsed.coverPhotoKey)
    : null;

  const values = {
    name: parsed.name,
    spec: resolvedSpec,
    productType: parsed.productType,
    caratSize: isRing && !carats ? parsed.caratSize : "",
    ...(parsed.caratOptions !== undefined ? { caratOptions: carats } : {}),
    supplier: parsed.supplier,
    category: parsed.category,
    salesCategory: parsed.salesCategory || parsed.category,
    costCents: baseCost,
    costCurrency: parsed.costCurrency,
    priceCents: basePrice,
    active: parsed.active,
    ringSizes:
      isRing && parsed.sizeOptions && parsed.sizeOptions.length > 0
        ? parsed.sizeOptions
        : null,
    ringOtherSize: isRing ? parsed.allowOtherSize : false,
    ...(parsed.productNotes !== undefined
      ? { productNotes: parsed.productNotes.trim() }
      : {}),
    ...(parsed.specNotes !== undefined
      ? { specNotes: parsed.specNotes.trim() }
      : {}),
    ...(normalized
      ? {
          coverPhotoKey: normalized.primary,
          coverPhotoKeys: normalized.gallery,
        }
      : {}),
    ...(parsed.photoKey !== undefined ? { photoKey: parsed.photoKey } : {}),
    updatedAt: now,
  };

  if (parsed.id) {
    await db.update(products).set(values).where(eq(products.id, parsed.id));
  } else {
    const existingStandalone = await db
      .select()
      .from(products)
      .where(and(eq(products.name, parsed.name), eq(products.spec, "")));
    const blankRow = existingStandalone[0];

    if (
      blankRow &&
      blankRow.costCents === 0 &&
      blankRow.priceCents === 0 &&
      !blankRow.supplier &&
      !blankRow.specNotes
    ) {
      await db.update(products).set(values).where(eq(products.id, blankRow.id));
    } else {
      const groupRows = await db
        .select({ sortOrder: products.sortOrder })
        .from(products)
        .where(eq(products.name, parsed.name));
      const nextSort =
        groupRows.length > 0
          ? Math.max(...groupRows.map((r) => r.sortOrder)) + 1
          : 0;
      if (blankRow && parsed.promoteStandaloneSpec) {
        await db
          .update(products)
          .set({ spec: parsed.promoteStandaloneSpec, updatedAt: now })
          .where(eq(products.id, blankRow.id));
      }
      await db.insert(products).values({
        ...values,
        sortOrder: nextSort,
        createdAt: now,
      });
    }
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/orders");
}

export async function reorderProductVariantsAction(orderedIds: string[]) {
  await requireAdmin();
  const ids = z.array(z.string().min(1)).max(100).parse(orderedIds);
  if (ids.length === 0) return;
  const db = getDb();
  const now = new Date();
  const updates = ids.map((id, i) =>
    db
      .update(products)
      .set({ sortOrder: i, updatedAt: now })
      .where(eq(products.id, id))
  );
  await db.batch([updates[0], ...updates.slice(1)]);
  revalidatePath("/admin/products");
  revalidatePath("/admin/orders");
}

export async function deleteProductAction(productId: string) {
  await requireAdmin();
  const db = getDb();
  await db.delete(products).where(eq(products.id, productId));
  revalidatePath("/admin/products");
  revalidatePath("/admin/orders");
}

export async function deleteProductGroupAction(productName: string) {
  await requireAdmin();
  const name = z.string().trim().min(1).max(160).parse(productName);
  const db = getDb();
  await db.delete(products).where(eq(products.name, name));
  revalidatePath("/admin/products");
  revalidatePath("/admin/orders");
}

export async function createCategoryAction(input: {
  name: string;
  description?: string;
}) {
  await requireAdmin();
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(60),
      description: z.string().trim().max(300).optional(),
    })
    .parse(input);

  const slug = parsed.name
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const db = getDb();
  await db
    .insert(categories)
    .values({
      name: parsed.name,
      slug: slug || crypto.randomUUID().slice(0, 8),
      description: parsed.description ?? "",
    })
    .onConflictDoNothing();

  revalidatePath("/admin/categories");
}

export async function updateCategoryAction(input: {
  id: string;
  name: string;
  description?: string;
}) {
  await requireAdmin();
  const parsed = z
    .object({
      id: z.string().min(1),
      name: z.string().trim().min(1).max(60),
      description: z.string().trim().max(300).optional(),
    })
    .parse(input);

  const slug = parsed.name
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const db = getDb();
  await db
    .update(categories)
    .set({
      name: parsed.name,
      slug: slug || crypto.randomUUID().slice(0, 8),
      description: parsed.description ?? "",
    })
    .where(eq(categories.id, parsed.id));

  revalidatePath("/admin/categories");
}

export async function deleteCategoryAction(categoryId: string) {
  await requireAdmin();
  const db = getDb();
  await db.delete(categories).where(eq(categories.id, categoryId));
  revalidatePath("/admin/categories");
}

export async function createManualOrderAction(
  input: CreateManualOrderInput
) {
  const admin = await requireAdmin();
  const parsed = createManualOrderInputSchema.parse(input);
  const db = getDb();

  const uniqueProductIds = Array.from(
    new Set(parsed.items.map((item) => item.productId))
  );

  const [productRows, existingCustomers] = await Promise.all([
    db.select().from(products).where(inArray(products.id, uniqueProductIds)),
    db
      .select({
        id: customers.id,
        name: customers.name,
        ig: customers.ig,
        phone: customers.phone,
        address: customers.address,
      })
      .from(customers),
  ]);

  if (
    parsed.customerId &&
    !existingCustomers.some((c) => c.id === parsed.customerId)
  ) {
    throw new Error("Selected customer not found.");
  }

  const now = new Date();
  const customerResolution = resolveCustomerForOrder({
    selectedCustomerId: parsed.customerId,
    customerName: parsed.customerName,
    ig: parsed.ig,
    phone: parsed.phone,
    address: parsed.address,
    existingCustomers,
  });

  const productMap = new Map(productRows.map((p) => [p.id, p]));
  const orderId = crypto.randomUUID();
  const orderDate = todayMY();
  const code = `SR-${orderDate.replace(/-/g, "").slice(2)}-${crypto
    .randomUUID()
    .slice(0, 4)
    .toUpperCase()}`;

  const batchData = buildManualOrderBatchData({
    orderId,
    code,
    orderDate,
    reviewedBy: admin.id,
    reviewedAt: now,
    parsed: {
      ...parsed,
      customerId: customerResolution.matchedCustomerId ?? undefined,
    },
    productMap,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const statements: any[] = [];

  if (customerResolution.newCustomer) {
    const nc = customerResolution.newCustomer;
    statements.push(
      db.insert(customers).values({
        id: nc.id,
        name: nc.name,
        ig: nc.ig,
        phone: nc.phone,
        address: nc.address,
        notes: "",
        createdAt: now,
        updatedAt: now,
      })
    );
  } else if (customerResolution.patch) {
    const p = customerResolution.patch;
    statements.push(
      db
        .update(customers)
        .set({
          ...(p.ig ? { ig: p.ig } : {}),
          ...(p.phone ? { phone: p.phone } : {}),
          ...(p.address ? { address: p.address } : {}),
          updatedAt: now,
        })
        .where(eq(customers.id, p.customerId))
    );
  }

  statements.push(
    db.insert(orders).values(batchData.orderValues),
    db.insert(orderLines).values(batchData.orderLineValues),
    db.insert(auditLogs).values(batchData.auditLogValues)
  );

  await db.batch([statements[0], ...statements.slice(1)]);

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/procurement");
  revalidatePath("/admin/customers");
  return { orderId, code };
}

export async function upsertCustomerAction(input: {
  id?: string;
  name: string;
  ig: string;
  phone: string;
  address: string;
  notes: string;
}) {
  await requireAdmin();
  const parsed = z
    .object({
      id: z.string().optional(),
      name: z.string().trim().min(1).max(160),
      ig: z.string().trim().max(160),
      phone: z.string().trim().max(60),
      address: z.string().trim().max(1200),
      notes: z.string().trim().max(1200),
    })
    .parse(input);

  const cleanIg = normalizeInstagramHandle(parsed.ig);
  const normPhone = normalizePhoneDigits(parsed.phone);
  const db = getDb();

  const existing = await db
    .select({ id: customers.id, ig: customers.ig, phone: customers.phone })
    .from(customers);

  if (cleanIg) {
    const dupIg = existing.find(
      (c) => c.id !== parsed.id && normalizeInstagramHandle(c.ig) === cleanIg
    );
    if (dupIg) {
      throw new Error(`Customer with Instagram @${cleanIg} already exists.`);
    }
  } else if (normPhone) {
    const dupPhone = existing.find(
      (c) =>
        c.id !== parsed.id &&
        !normalizeInstagramHandle(c.ig) &&
        normalizePhoneDigits(c.phone) === normPhone
    );
    if (dupPhone) {
      throw new Error("Customer with this phone number already exists.");
    }
  }

  const now = new Date();
  if (parsed.id) {
    await db
      .update(customers)
      .set({
        name: parsed.name,
        ig: cleanIg,
        phone: parsed.phone,
        address: parsed.address,
        notes: parsed.notes,
        updatedAt: now,
      })
      .where(eq(customers.id, parsed.id));
  } else {
    await db.insert(customers).values({
      name: parsed.name,
      ig: cleanIg,
      phone: parsed.phone,
      address: parsed.address,
      notes: parsed.notes,
      createdAt: now,
      updatedAt: now,
    });
  }

  revalidatePath("/admin/customers");
  revalidatePath("/admin/orders");
}

export async function migrateCustomersFromOrdersAction() {
  const admin = await requireAdmin();
  const db = getDb();
  const now = new Date();

  const [existingCustomers, allOrders] = await Promise.all([
    db
      .select({
        id: customers.id,
        name: customers.name,
        ig: customers.ig,
        phone: customers.phone,
        address: customers.address,
      })
      .from(customers),
    db
      .select({
        id: orders.id,
        code: orders.code,
        orderDate: orders.orderDate,
        customerId: orders.customerId,
        customerName: orders.customerName,
        ig: orders.ig,
        phone: orders.phone,
        address: orders.address,
        deletedAt: orders.deletedAt,
      })
      .from(orders),
  ]);

  const plan = planCustomerMigrationFromOrders({
    existingCustomers,
    orders: allOrders,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const statements: any[] = [];

  if (plan.createdCustomers.length > 0) {
    statements.push(
      db.insert(customers).values(
        plan.createdCustomers.map((nc) => ({
          id: nc.id,
          name: nc.name,
          ig: nc.ig,
          phone: nc.phone,
          address: nc.address,
          notes: "",
          createdAt: now,
          updatedAt: now,
        }))
      )
    );
  }

  for (const patch of plan.customerPatches) {
    statements.push(
      db
        .update(customers)
        .set({
          ...(patch.ig ? { ig: patch.ig } : {}),
          ...(patch.phone ? { phone: patch.phone } : {}),
          ...(patch.address ? { address: patch.address } : {}),
          updatedAt: now,
        })
        .where(eq(customers.id, patch.customerId))
    );
  }

  for (const link of plan.orderLinks) {
    statements.push(
      db
        .update(orders)
        .set({ customerId: link.customerId })
        .where(eq(orders.id, link.orderId))
    );
  }

  if (statements.length > 0) {
    statements.push(
      db.insert(auditLogs).values({
        action: "MIGRATE_CUSTOMERS_FROM_ORDERS",
        reviewedBy: admin.id,
        note: `Created ${plan.createdCustomers.length} customer(s), updated ${plan.customerPatches.length}, linked ${plan.orderLinks.length} order(s).`,
      })
    );
    await db.batch([statements[0], ...statements.slice(1)]);
  }

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/customers");

  return {
    createdCustomers: plan.createdCustomers.length,
    updatedCustomers: plan.customerPatches.length,
    linkedOrders: plan.orderLinks.length,
    skippedNoIdentifier: plan.skippedNoIdentifier,
  };
}

export async function deleteCustomerAction(customerId: string) {
  await requireAdmin();
  const db = getDb();
  await db.delete(customers).where(eq(customers.id, customerId));
  revalidatePath("/admin/customers");
  revalidatePath("/admin/orders");
}

export async function updateStoreSettingsAction(input: {
  brandName: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountHolder: string;
  refundPolicyText: string;
}) {
  const admin = await requireAdmin();
  const parsed = z
    .object({
      brandName: z.string().trim().min(1).max(80),
      bankName: z.string().trim().max(120),
      bankAccountNo: z.string().trim().max(80),
      bankAccountHolder: z.string().trim().max(120),
      refundPolicyText: z.string().trim().min(1).max(2000),
    })
    .parse(input);

  const db = getDb();
  await db
    .insert(storeSettings)
    .values({
      id: "default",
      ...parsed,
      westShippingCents: 0,
      eastShippingCents: 700,
      updatedBy: admin.id,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: storeSettings.id,
      set: {
        ...parsed,
        updatedBy: admin.id,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/admin/settings");
}

export async function revokePasskeyAction(credentialId: string) {
  const admin = await requireAdmin();
  const parsedCredentialId = z.string().trim().min(1).parse(credentialId);
  const db = getDb();

  const deleted = await db
    .delete(authenticators)
    .where(
      and(
        eq(authenticators.credentialID, parsedCredentialId),
        eq(authenticators.userId, admin.id)
      )
    )
    .returning({ credentialID: authenticators.credentialID });

  if (deleted.length === 0) {
    throw new Error("Passkey not found.");
  }

  revalidatePath("/admin/settings");
}

export async function revokeAllSessionsAction() {
  const admin = await requireAdmin();
  const db = getDb();
  await db
    .update(users)
    .set({ tokenVersion: sql`${users.tokenVersion} + 1` })
    .where(eq(users.id, admin.id));

  revalidatePath("/admin/settings");
  await signOut({ redirectTo: "/admin/login" });
}

const LEGACY_STATUS_MAP: Record<
  string,
  "PENDING" | "APPROVED" | "SHIPPED" | "CANCELLED"
> = {
  待付款: "PENDING",
  已付款: "APPROVED",
  已发货: "SHIPPED",
  已取消: "CANCELLED",
};

export async function importLegacyRecordsBatchAction(input: {
  products: Array<Record<string, unknown>>;
  customers: Array<Record<string, unknown>>;
  orders: Array<Record<string, unknown>>;
}) {
  const admin = await requireAdmin();
  const db = getDb();

  let importedProducts = 0;
  let importedCustomers = 0;
  let importedOrders = 0;

  for (const p of input.products) {
    const categoryName = String(p.salesCategory || p.category || "").trim();
    if (categoryName) {
      await db
        .insert(categories)
        .values({
          name: categoryName,
          slug:
            categoryName
              .toLowerCase()
              .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-") ||
            crypto.randomUUID().slice(0, 8),
        })
        .onConflictDoNothing();
    }

    await db
      .insert(products)
      .values({
        id: String(p.id),
        name: String(p.name),
        spec: String(p.spec),
        supplier: String(p.supplier ?? ""),
        category: String(p.category ?? ""),
        salesCategory: String(p.salesCategory ?? ""),
        productNotes: String(p.productNotes ?? ""),
        specNotes: String(p.specNotes ?? ""),
        costCents: Number(p.cost ?? 0),
        costCurrency: String(p.costCurrency || "CNY"),
        priceCents: Number(p.price ?? 0),
        active: Boolean(p.active ?? true),
        ringSizes: Array.isArray(p.ringSizes)
          ? (p.ringSizes as string[])
          : null,
        ringOtherSize: p.ringOtherSize !== false,
      })
      .onConflictDoNothing();
    importedProducts += 1;
  }

  for (const c of input.customers) {
    await db
      .insert(customers)
      .values({
        id: String(c.id),
        name: String(c.name),
        ig: String(c.ig ?? ""),
        phone: String(c.phone ?? ""),
        address: String(c.address ?? ""),
        notes: String(c.notes ?? ""),
      })
      .onConflictDoNothing();
    importedCustomers += 1;
  }

  for (const o of input.orders) {
    const orderId = String(o.id);
    const attachment = o.attachment as
      | { id: string; name: string; type: string; size: number }
      | null
      | undefined;

    const shippingCents = Number(o.shipping ?? 0);
    await db
      .insert(orders)
      .values({
        id: orderId,
        code: String(o.code),
        orderDate: String(o.date),
        batch: String(o.batch ?? ""),
        tracking: String(o.tracking ?? ""),
        status: LEGACY_STATUS_MAP[String(o.status)] ?? "PENDING",
        shippingRegion: shippingCents >= 700 ? "EAST_MY" : "WEST_MY",
        shippingCents,
        discountCents: Number(o.discount ?? 0),
        discountRate:
          typeof o.discountRate === "number" ? o.discountRate : null,
        customerId: o.customerId ? String(o.customerId) : null,
        customerName: String(o.customer),
        ig: String(o.ig ?? ""),
        phone: String(o.phone ?? ""),
        address: String(o.address ?? ""),
        notes: String(o.notes ?? ""),
        customerNotes: String(o.customerNotes ?? ""),
        receiptMime: attachment?.type ?? null,
        receiptSize: attachment?.size ?? null,
        receiptName: attachment?.name ?? null,
        deletedAt: o.deletedAt ? String(o.deletedAt) : null,
        reviewedBy: admin.id,
        reviewedAt: new Date(),
      })
      .onConflictDoNothing();

    const lines = Array.isArray(o.lines)
      ? (o.lines as Array<Record<string, unknown>>)
      : [];
    for (const l of lines) {
      const custom = l.customization as
        | { size?: string; color?: string; fee?: number }
        | null
        | undefined;
      await db
        .insert(orderLines)
        .values({
          id: String(l.id),
          orderId,
          productId: l.product ? String(l.product) : null,
          name: String(l.name),
          spec: String(l.spec),
          supplier: String(l.supplier ?? ""),
          salesCategory: String(l.salesCategory ?? ""),
          qty: Number(l.qty ?? 1),
          bought: Number(l.bought ?? 0),
          costCents: Number(l.cost ?? 0),
          costCurrency: String(l.costCurrency || "CNY"),
          priceCents: Number(l.price ?? 0),
          ringSize: String(l.ringSize ?? ""),
          customSize: String(custom?.size ?? ""),
          customColor: String(custom?.color ?? ""),
          customFeeCents: Number(custom?.fee ?? 0),
        })
        .onConflictDoNothing();
    }

    importedOrders += 1;
  }

  await db.insert(auditLogs).values({
    action: "IMPORT_LEGACY_BACKUP",
    reviewedBy: admin.id,
    note: `Chunk imported ${importedProducts} products, ${importedCustomers} customers, ${importedOrders} orders.`,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/procurement");
  revalidatePath("/admin/products");
  revalidatePath("/admin/categories");

  return { importedProducts, importedCustomers, importedOrders };
}

export async function importLegacyBackupAction(jsonText: string) {
  const admin = await requireAdmin();
  const payload = JSON.parse(jsonText) as {
    format?: string;
    state?: {
      schema?: number;
      products?: Array<Record<string, unknown>>;
      customers?: Array<Record<string, unknown>>;
      orders?: Array<Record<string, unknown>>;
    };
    files?: Array<{ id: string; data: string }>;
  };

  if (
    payload.format !== "jewelry-order-book" ||
    payload.state?.schema !== 1 ||
    !Array.isArray(payload.state.products) ||
    !Array.isArray(payload.state.orders)
  ) {
    throw new Error(
      "Invalid backup file. Expected format: 'jewelry-order-book' (schema 1)."
    );
  }

  const db = getDb();
  const fileMap = new Map(
    (payload.files ?? []).map((f) => [f.id, f.data] as const)
  );
  const r2Ready = isR2Configured();

  let importedProducts = 0;
  let importedCustomers = 0;
  let importedOrders = 0;

  for (const p of payload.state.products) {
    const categoryName = String(p.salesCategory || p.category || "").trim();
    if (categoryName) {
      await db
        .insert(categories)
        .values({
          name: categoryName,
          slug:
            categoryName
              .toLowerCase()
              .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-") ||
            crypto.randomUUID().slice(0, 8),
        })
        .onConflictDoNothing();
    }

    await db
      .insert(products)
      .values({
        id: String(p.id),
        name: String(p.name),
        spec: String(p.spec),
        supplier: String(p.supplier ?? ""),
        category: String(p.category ?? ""),
        salesCategory: String(p.salesCategory ?? ""),
        productNotes: String(p.productNotes ?? ""),
        specNotes: String(p.specNotes ?? ""),
        costCents: Number(p.cost ?? 0),
        costCurrency: String(p.costCurrency || "CNY"),
        priceCents: Number(p.price ?? 0),
        active: Boolean(p.active ?? true),
        ringSizes: Array.isArray(p.ringSizes)
          ? (p.ringSizes as string[])
          : null,
        ringOtherSize: p.ringOtherSize !== false,
      })
      .onConflictDoNothing();
    importedProducts += 1;
  }

  for (const c of payload.state.customers ?? []) {
    await db
      .insert(customers)
      .values({
        id: String(c.id),
        name: String(c.name),
        ig: String(c.ig ?? ""),
        phone: String(c.phone ?? ""),
        address: String(c.address ?? ""),
        notes: String(c.notes ?? ""),
      })
      .onConflictDoNothing();
    importedCustomers += 1;
  }

  for (const o of payload.state.orders) {
    const orderId = String(o.id);
    const attachment = o.attachment as
      | { id: string; name: string; type: string; size: number }
      | null
      | undefined;

    let receiptKey: string | null = null;
    if (
      r2Ready &&
      attachment?.id &&
      ["image/jpeg", "image/png", "application/pdf"].includes(attachment.type)
    ) {
      const dataUrl = fileMap.get(attachment.id);
      if (typeof dataUrl === "string" && dataUrl.includes(",")) {
        const base64 = dataUrl.split(",")[1];
        const bytes = Uint8Array.from(Buffer.from(base64, "base64"));
        if (bytes.byteLength <= 5 * 1024 * 1024) {
          receiptKey = await uploadPrivateReceipt({
            orderId,
            fileName: attachment.name,
            mimeType: attachment.type,
            body: bytes,
          });
        }
      }
    }

    const shippingCents = Number(o.shipping ?? 0);
    await db
      .insert(orders)
      .values({
        id: orderId,
        code: String(o.code),
        orderDate: String(o.date),
        batch: String(o.batch ?? ""),
        tracking: String(o.tracking ?? ""),
        status: LEGACY_STATUS_MAP[String(o.status)] ?? "PENDING",
        shippingRegion: shippingCents >= 700 ? "EAST_MY" : "WEST_MY",
        shippingCents,
        discountCents: Number(o.discount ?? 0),
        discountRate:
          typeof o.discountRate === "number" ? o.discountRate : null,
        customerId: o.customerId ? String(o.customerId) : null,
        customerName: String(o.customer),
        ig: String(o.ig ?? ""),
        phone: String(o.phone ?? ""),
        address: String(o.address ?? ""),
        notes: String(o.notes ?? ""),
        customerNotes: String(o.customerNotes ?? ""),
        receiptKey,
        receiptMime: attachment?.type ?? null,
        receiptSize: attachment?.size ?? null,
        receiptName: attachment?.name ?? null,
        deletedAt: o.deletedAt ? String(o.deletedAt) : null,
        reviewedBy: admin.id,
        reviewedAt: new Date(),
      })
      .onConflictDoNothing();

    const lines = Array.isArray(o.lines)
      ? (o.lines as Array<Record<string, unknown>>)
      : [];
    for (const l of lines) {
      const custom = l.customization as
        | { size?: string; color?: string; fee?: number }
        | null
        | undefined;
      await db
        .insert(orderLines)
        .values({
          id: String(l.id),
          orderId,
          productId: l.product ? String(l.product) : null,
          name: String(l.name),
          spec: String(l.spec),
          supplier: String(l.supplier ?? ""),
          salesCategory: String(l.salesCategory ?? ""),
          qty: Number(l.qty ?? 1),
          bought: Number(l.bought ?? 0),
          costCents: Number(l.cost ?? 0),
          costCurrency: String(l.costCurrency || "CNY"),
          priceCents: Number(l.price ?? 0),
          ringSize: String(l.ringSize ?? ""),
          customSize: String(custom?.size ?? ""),
          customColor: String(custom?.color ?? ""),
          customFeeCents: Number(custom?.fee ?? 0),
        })
        .onConflictDoNothing();
    }

    importedOrders += 1;
  }

  await db.insert(auditLogs).values({
    action: "IMPORT_LEGACY_BACKUP",
    reviewedBy: admin.id,
    note: `Imported ${importedProducts} products, ${importedCustomers} customers, ${importedOrders} orders.`,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/procurement");
  revalidatePath("/admin/products");
  revalidatePath("/admin/categories");

  return { importedProducts, importedCustomers, importedOrders };
}
