import { z } from "zod";
import { toCents } from "./format";

export const manualOrderItemInputSchema = z.object({
  productId: z.string().trim().min(1),
  qty: z.number().int().min(1).max(9999),
  caratLabel: z.string().trim().max(60).optional().default(""),
  ringSize: z.string().trim().max(30).optional().default(""),
  customSize: z.string().trim().max(100).optional().default(""),
  customColor: z.string().trim().max(100).optional().default(""),
  customFeeMYR: z.string().optional().default("0"),
});

export const createManualOrderInputSchema = z.object({
  customerId: z.string().trim().min(1).optional(),
  customerName: z.string().trim().min(1).max(160),
  ig: z.string().trim().max(160),
  phone: z.string().trim().max(60),
  address: z.string().trim().max(1200),
  shippingRegion: z.enum(["WEST_MY", "EAST_MY"]),
  batch: z.string().trim().max(80),
  discountMYR: z.string(),
  notes: z.string().trim().max(1200),
  items: z.array(manualOrderItemInputSchema).min(1).max(50),
});

export type ManualOrderItemInput = z.infer<typeof manualOrderItemInputSchema>;
export type CreateManualOrderInput = z.infer<
  typeof createManualOrderInputSchema
>;

export interface ManualOrderProductSnapshot {
  id: string;
  name: string;
  spec: string;
  supplier: string;
  category: string;
  salesCategory: string;
  productType: string;
  caratSize: string;
  caratOptions: Array<{
    label: string;
    costCents: number;
    priceCents: number;
  }> | null;
  costCents: number;
  costCurrency: string;
  priceCents: number;
}

export interface ResolvedOrderLineInsert {
  id: string;
  orderId: string;
  productId: string;
  name: string;
  spec: string;
  supplier: string;
  salesCategory: string;
  qty: number;
  bought: number;
  costCents: number;
  costCurrency: string;
  priceCents: number;
  ringSize: string;
  customSize: string;
  customColor: string;
  customFeeCents: number;
}

export function resolveManualOrderLine(
  orderId: string,
  item: ManualOrderItemInput,
  product: ManualOrderProductSnapshot,
  lineId = crypto.randomUUID()
): ResolvedOrderLineInsert {
  const caratOptions = product.caratOptions ?? [];
  let selectedCarat:
    | { label: string; costCents: number; priceCents: number }
    | undefined;

  if (caratOptions.length > 0) {
    const requested = item.caratLabel.trim();
    if (requested) {
      selectedCarat = caratOptions.find((c) => c.label === requested);
      if (!selectedCarat) {
        throw new Error(
          `Invalid carat option "${requested}" for ${product.name}.`
        );
      }
    } else {
      selectedCarat = caratOptions[0];
    }
  }

  const carat =
    selectedCarat?.label ??
    (product.productType === "RING" ? product.caratSize.trim() : "");
  const unitCostCents = selectedCarat
    ? selectedCarat.costCents
    : product.costCents;
  const unitPriceCents = selectedCarat
    ? selectedCarat.priceCents
    : product.priceCents;

  const baseSpec = product.spec.trim();
  const lineSpec =
    carat && baseSpec && carat.toLowerCase() !== baseSpec.toLowerCase()
      ? `${carat} · ${baseSpec}`
      : baseSpec || carat;

  return {
    id: lineId,
    orderId,
    productId: product.id,
    name: product.name,
    spec: lineSpec,
    supplier: product.supplier,
    salesCategory: product.salesCategory || product.category,
    qty: item.qty,
    bought: 0,
    costCents: unitCostCents,
    costCurrency: product.costCurrency,
    priceCents: unitPriceCents,
    ringSize: item.ringSize.trim(),
    customSize: item.customSize.trim(),
    customColor: item.customColor.trim(),
    customFeeCents: toCents(item.customFeeMYR || "0"),
  };
}

/**
 * Merges structurally identical line items within the same order so redundant
 * duplicate rows are never written to `order_lines`, while preserving distinct
 * variants, carat selections, ring sizes, and custom details as separate rows.
 */
export function coalesceResolvedOrderLines(
  lines: ResolvedOrderLineInsert[]
): ResolvedOrderLineInsert[] {
  const merged = new Map<string, ResolvedOrderLineInsert>();

  for (const line of lines) {
    const identityKey = JSON.stringify([
      line.productId,
      line.spec,
      line.supplier,
      line.costCents,
      line.costCurrency,
      line.priceCents,
      line.ringSize,
      line.customSize,
      line.customColor,
    ]);

    const existing = merged.get(identityKey);
    if (!existing) {
      merged.set(identityKey, { ...line });
      continue;
    }

    const combinedQty = existing.qty + line.qty;
    if (combinedQty > 9999) {
      throw new Error(
        `Combined quantity for "${line.name}" cannot exceed 9999.`
      );
    }

    existing.qty = combinedQty;
    existing.customFeeCents += line.customFeeCents;
  }

  return Array.from(merged.values());
}

export function buildManualOrderBatchData(params: {
  orderId: string;
  code: string;
  orderDate: string;
  reviewedBy: string;
  reviewedAt: Date;
  parsed: CreateManualOrderInput;
  productMap: Map<string, ManualOrderProductSnapshot>;
}) {
  const { orderId, code, orderDate, reviewedBy, reviewedAt, parsed, productMap } =
    params;

  const resolvedRaw = parsed.items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new Error(`Selected product (${item.productId}) not found.`);
    }
    return resolveManualOrderLine(orderId, item, product);
  });

  const orderLineValues = coalesceResolvedOrderLines(resolvedRaw);
  const shippingCents = parsed.shippingRegion === "EAST_MY" ? 700 : 0;

  return {
    orderValues: {
      id: orderId,
      code,
      orderDate,
      batch: parsed.batch,
      status: "PENDING" as const,
      shippingRegion: parsed.shippingRegion,
      shippingCents,
      discountCents: toCents(parsed.discountMYR),
      customerId: parsed.customerId || null,
      customerName: parsed.customerName,
      ig: parsed.ig,
      phone: parsed.phone,
      address: parsed.address,
      notes: parsed.notes,
      reviewedBy,
      reviewedAt,
    },
    orderLineValues,
    auditLogValues: {
      orderId,
      action: "CREATE_ORDER",
      fromStatus: null,
      toStatus: "PENDING",
      reviewedBy,
      note: `Manual order created from admin dashboard (${orderLineValues.length} line item${orderLineValues.length === 1 ? "" : "s"}).`,
    },
  };
}
