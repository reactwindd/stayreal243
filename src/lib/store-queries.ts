import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, products, storeSettings } from "@/db/schema";

export interface PublicCaratOption {
  label: string;
  priceCents: number;
}

export interface PublicVariant {
  id: string;
  spec: string;
  sortOrder: number;
  caratSize: string;
  caratOptions: PublicCaratOption[] | null;
  priceCents: number;
  specNotes: string;
  ringSizes: string[] | null;
  ringOtherSize: boolean;
  photoKey: string | null;
}

export interface PublicProduct {
  id: string;
  name: string;
  category: string;
  productType: "STANDARD" | "RING";
  productNotes: string;
  gallery: string[];
  minPriceCents: number;
  maxPriceCents: number;
  latestUpdatedMs: number;
  isStandalone: boolean;
  variants: PublicVariant[];
}

export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface PublicStoreInfo {
  brandName: string;
  westShippingCents: number;
  eastShippingCents: number;
  refundPolicyText: string;
}

type RawPublicProductRow = {
  id: string;
  name: string;
  spec: string;
  sortOrder: number;
  productType: string;
  caratSize: string;
  caratOptions: Array<{ label: string; costCents?: number; priceCents: number }> | null;
  category: string;
  salesCategory: string;
  productNotes: string;
  specNotes: string;
  priceCents: number;
  ringSizes: string[] | null;
  ringOtherSize: boolean;
  coverPhotoKey: string | null;
  coverPhotoKeys: string[] | null;
  photoKey: string | null;
  updatedAt: Date;
};

function sanitizeCaratOptions(
  opts: RawPublicProductRow["caratOptions"]
): PublicCaratOption[] | null {
  if (!opts || opts.length === 0) return null;
  return opts.map((c) => ({
    label: c.label,
    priceCents: c.priceCents,
  }));
}

function collectRowPrices(row: PublicVariant): number[] {
  if (row.caratOptions && row.caratOptions.length > 0) {
    return row.caratOptions.map((c) => c.priceCents).filter((p) => p > 0);
  }
  return row.priceCents > 0 ? [row.priceCents] : [];
}

function buildPublicProductGroup(rows: RawPublicProductRow[]): PublicProduct {
  const orderedRows = [...rows].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return b.updatedAt.getTime() - a.updatedAt.getTime();
  });

  const first = orderedRows[0];
  const gallerySet = new Set<string>();
  for (const row of orderedRows) {
    for (const k of row.coverPhotoKeys ?? []) {
      if (k) gallerySet.add(k);
    }
    if (row.coverPhotoKey) gallerySet.add(row.coverPhotoKey);
  }
  if (gallerySet.size === 0) {
    for (const row of orderedRows) {
      if (row.photoKey) gallerySet.add(row.photoKey);
    }
  }

  const variants: PublicVariant[] = orderedRows.map((row) => ({
    id: row.id,
    spec: row.spec,
    sortOrder: row.sortOrder,
    caratSize: row.caratSize,
    caratOptions: sanitizeCaratOptions(row.caratOptions),
    priceCents: row.priceCents,
    specNotes: row.specNotes,
    ringSizes: row.ringSizes,
    ringOtherSize: row.ringOtherSize,
    photoKey: row.photoKey,
  }));

  const prices = variants.flatMap(collectRowPrices);
  const minPriceCents = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPriceCents = prices.length > 0 ? Math.max(...prices) : 0;
  const latestUpdatedMs = Math.max(
    ...orderedRows.map((r) => r.updatedAt.getTime())
  );
  const productNotes =
    orderedRows.find((r) => r.productNotes.trim())?.productNotes.trim() ?? "";

  return {
    id: first.id,
    name: first.name,
    category: first.category || first.salesCategory || "",
    productType: first.productType === "RING" ? "RING" : "STANDARD",
    productNotes,
    gallery: Array.from(gallerySet),
    minPriceCents,
    maxPriceCents,
    latestUpdatedMs,
    isStandalone: variants.length === 1 && variants[0].spec.trim() === "",
    variants,
  };
}

const DEFAULT_STORE_INFO: PublicStoreInfo = {
  brandName: "stayreal243",
  westShippingCents: 0,
  eastShippingCents: 700,
  refundPolicyText:
    "All orders are made-to-order / just-in-time from our partner factories and are strictly non-refundable once payment is verified.",
};

export async function getPublicStoreInfo(): Promise<PublicStoreInfo> {
  const db = getDb();
  const [row] = await db
    .select({
      brandName: storeSettings.brandName,
      westShippingCents: storeSettings.westShippingCents,
      eastShippingCents: storeSettings.eastShippingCents,
      refundPolicyText: storeSettings.refundPolicyText,
    })
    .from(storeSettings)
    .where(eq(storeSettings.id, "default"))
    .limit(1);

  return row ?? DEFAULT_STORE_INFO;
}

const publicProductSelect = {
  id: products.id,
  name: products.name,
  spec: products.spec,
  sortOrder: products.sortOrder,
  productType: products.productType,
  caratSize: products.caratSize,
  caratOptions: products.caratOptions,
  category: products.category,
  salesCategory: products.salesCategory,
  productNotes: products.productNotes,
  specNotes: products.specNotes,
  priceCents: products.priceCents,
  ringSizes: products.ringSizes,
  ringOtherSize: products.ringOtherSize,
  coverPhotoKey: products.coverPhotoKey,
  coverPhotoKeys: products.coverPhotoKeys,
  photoKey: products.photoKey,
  updatedAt: products.updatedAt,
};

export async function getPublicCatalogData(): Promise<{
  store: PublicStoreInfo;
  categories: PublicCategory[];
  products: PublicProduct[];
}> {
  const db = getDb();
  const [store, categoryRows, productRows] = await Promise.all([
    getPublicStoreInfo(),
    db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        description: categories.description,
      })
      .from(categories)
      .orderBy(asc(categories.name)),
    db
      .select(publicProductSelect)
      .from(products)
      .where(eq(products.active, true))
      .orderBy(asc(products.sortOrder), desc(products.updatedAt)),
  ]);

  const byName = new Map<string, RawPublicProductRow[]>();
  for (const row of productRows) {
    const existing = byName.get(row.name);
    if (existing) {
      existing.push(row);
    } else {
      byName.set(row.name, [row]);
    }
  }

  const grouped = Array.from(byName.values())
    .map(buildPublicProductGroup)
    .sort((a, b) => b.latestUpdatedMs - a.latestUpdatedMs);

  return {
    store,
    categories: categoryRows,
    products: grouped,
  };
}

export async function getPublicProductById(productId: string): Promise<{
  store: PublicStoreInfo;
  product: PublicProduct;
  selectedVariantId: string;
} | null> {
  const db = getDb();
  const [match] = await db
    .select({ id: products.id, name: products.name })
    .from(products)
    .where(and(eq(products.id, productId), eq(products.active, true)))
    .limit(1);

  if (!match) return null;

  const [store, groupRows] = await Promise.all([
    getPublicStoreInfo(),
    db
      .select(publicProductSelect)
      .from(products)
      .where(and(eq(products.name, match.name), eq(products.active, true)))
      .orderBy(asc(products.sortOrder), desc(products.updatedAt)),
  ]);

  if (groupRows.length === 0) return null;

  return {
    store,
    product: buildPublicProductGroup(groupRows),
    selectedVariantId: match.id,
  };
}
