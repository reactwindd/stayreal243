import { computeOrderTotalCents } from "./format";

export interface MatchableCustomer {
  id: string;
  name: string;
  ig: string;
  phone: string;
  address: string;
  notes?: string;
}

export interface MigrationOrderSnapshot {
  id: string;
  code: string;
  orderDate: string;
  customerId: string | null;
  customerName: string;
  ig: string;
  phone: string;
  address: string;
  deletedAt: string | null;
}

export function normalizeInstagramHandle(raw: string): string {
  let cleaned = raw.trim();
  if (!cleaned) return "";

  const urlMatch = cleaned.match(
    /(?:https?:\/\/)?(?:www\.)?instagram\.com\/([^/?#\s]+)/i
  );
  if (urlMatch?.[1]) {
    cleaned = urlMatch[1];
  }

  return cleaned.replace(/^@+/, "").trim().toLowerCase();
}

export function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7) return "";
  // Normalize Malaysian local format 01x... -> 601x...
  if (digits.startsWith("0") && digits.length >= 9 && digits.length <= 11) {
    return `60${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Matches a customer deterministically using Instagram handle first (unique
 * social identity), falling back to normalized phone digits for WhatsApp /
 * offline buyers without an IG handle.
 */
export function findMatchingCustomer<T extends MatchableCustomer>(
  candidate: { ig: string; phone: string },
  existingCustomers: T[]
): T | null {
  const normIg = normalizeInstagramHandle(candidate.ig);
  if (normIg) {
    const byIg = existingCustomers.find(
      (c) => normalizeInstagramHandle(c.ig) === normIg
    );
    if (byIg) return byIg;
  }

  const normPhone = normalizePhoneDigits(candidate.phone);
  if (normPhone) {
    const byPhone = existingCustomers.find(
      (c) => normalizePhoneDigits(c.phone) === normPhone
    );
    if (byPhone) return byPhone;
  }

  return null;
}

export interface CustomerPatch {
  customerId: string;
  ig?: string;
  phone?: string;
  address?: string;
}

/**
 * Resolves how an order (new or historical) maps to `customers`:
 * - Matches an existing customer (via IG handle first, then phone digits),
 *   filling any missing profile fields without overwriting saved data.
 * - Creates a new customer profile only when at least a normalized IG handle
 *   or valid phone (>= 7 digits) exists so unrelated same-name orders never merge.
 */
export function resolveCustomerForOrder<T extends MatchableCustomer>(params: {
  selectedCustomerId?: string | null;
  customerName: string;
  ig: string;
  phone: string;
  address: string;
  existingCustomers: T[];
  generateId?: () => string;
}): {
  matchedCustomerId: string | null;
  newCustomer: MatchableCustomer | null;
  patch: CustomerPatch | null;
} {
  const {
    selectedCustomerId,
    customerName,
    ig,
    phone,
    address,
    existingCustomers,
    generateId = () => crypto.randomUUID(),
  } = params;

  const cleanIg = normalizeInstagramHandle(ig);
  const cleanPhone = phone.trim();
  const cleanAddress = address.trim();
  const normPhone = normalizePhoneDigits(cleanPhone);

  let matched: T | undefined;
  if (selectedCustomerId) {
    matched = existingCustomers.find((c) => c.id === selectedCustomerId);
  }
  if (!matched) {
    matched =
      findMatchingCustomer(
        { ig: cleanIg, phone: cleanPhone },
        existingCustomers
      ) ?? undefined;
  }

  if (matched) {
    const nextPatch: CustomerPatch = { customerId: matched.id };
    let hasPatch = false;

    if (!normalizeInstagramHandle(matched.ig) && cleanIg) {
      nextPatch.ig = cleanIg;
      hasPatch = true;
    }
    if (!normalizePhoneDigits(matched.phone) && normPhone) {
      nextPatch.phone = cleanPhone;
      hasPatch = true;
    }
    if (!matched.address.trim() && cleanAddress) {
      nextPatch.address = cleanAddress;
      hasPatch = true;
    }

    return {
      matchedCustomerId: matched.id,
      newCustomer: null,
      patch: hasPatch ? nextPatch : null,
    };
  }

  if (!cleanIg && !normPhone) {
    return {
      matchedCustomerId: null,
      newCustomer: null,
      patch: null,
    };
  }

  const created: MatchableCustomer = {
    id: generateId(),
    name: customerName.trim(),
    ig: cleanIg,
    phone: cleanPhone,
    address: cleanAddress,
    notes: "",
  };

  return {
    matchedCustomerId: created.id,
    newCustomer: created,
    patch: null,
  };
}

/**
 * Idempotently plans customer profile creation & order linking for recent/existing
 * unlinked orders. Processes newest orders first so newly created customer profiles
 * receive the most recent shipping address & contact details.
 */
export function planCustomerMigrationFromOrders(params: {
  existingCustomers: MatchableCustomer[];
  orders: MigrationOrderSnapshot[];
  generateId?: () => string;
}) {
  const { existingCustomers, orders, generateId = () => crypto.randomUUID() } =
    params;

  const workingCustomers: MatchableCustomer[] = existingCustomers.map((c) => ({
    ...c,
  }));
  const existingCustomerIds = new Set(workingCustomers.map((c) => c.id));
  const createdCustomers: MatchableCustomer[] = [];
  const patchesById = new Map<string, CustomerPatch>();
  const orderLinks: Array<{ orderId: string; customerId: string }> = [];
  let skippedNoIdentifier = 0;

  const activeUnlinked = [...orders]
    .filter((o) => !o.deletedAt)
    .filter((o) => !o.customerId || !existingCustomerIds.has(o.customerId))
    .sort((a, b) => b.orderDate.localeCompare(a.orderDate));

  for (const order of activeUnlinked) {
    const resolved = resolveCustomerForOrder({
      customerName: order.customerName,
      ig: order.ig,
      phone: order.phone,
      address: order.address,
      existingCustomers: workingCustomers,
      generateId,
    });

    if (!resolved.matchedCustomerId) {
      skippedNoIdentifier += 1;
      continue;
    }

    if (resolved.newCustomer) {
      workingCustomers.push(resolved.newCustomer);
      createdCustomers.push(resolved.newCustomer);
      existingCustomerIds.add(resolved.newCustomer.id);
    }

    if (resolved.patch) {
      const prevTarget = workingCustomers.find(
        (c) => c.id === resolved.patch!.customerId
      );
      if (prevTarget) {
        if (resolved.patch.ig) prevTarget.ig = resolved.patch.ig;
        if (resolved.patch.phone) prevTarget.phone = resolved.patch.phone;
        if (resolved.patch.address) prevTarget.address = resolved.patch.address;
      }

      const prevPatch = patchesById.get(resolved.patch.customerId) ?? {
        customerId: resolved.patch.customerId,
      };
      patchesById.set(resolved.patch.customerId, {
        ...prevPatch,
        ...resolved.patch,
      });
    }

    orderLinks.push({
      orderId: order.id,
      customerId: resolved.matchedCustomerId,
    });
  }

  return {
    createdCustomers,
    customerPatches: Array.from(patchesById.values()),
    orderLinks,
    skippedNoIdentifier,
  };
}

export interface CustomerDirectoryStatOrder {
  id: string;
  code: string;
  orderDate: string;
  status: string;
  totalCents: number;
}

export interface EnrichedCustomerSummary {
  id: string;
  name: string;
  ig: string;
  phone: string;
  address: string;
  notes: string;
  orderCount: number;
  paidSpentCents: number;
  lastOrderDate: string | null;
  recentOrders: CustomerDirectoryStatOrder[];
}

export function computeCustomerDirectoryStats(params: {
  customers: Array<{
    id: string;
    name: string;
    ig: string;
    phone: string;
    address: string;
    notes: string;
  }>;
  orders: Array<{
    id: string;
    code: string;
    orderDate: string;
    status: string;
    shippingCents: number;
    discountCents: number;
    customerId: string | null;
    ig: string;
    phone: string;
    deletedAt: string | null;
  }>;
  orderLines: Array<{
    orderId: string;
    priceCents: number;
    qty: number;
    customFeeCents: number;
  }>;
}): {
  customers: EnrichedCustomerSummary[];
  unlinkedOrderCount: number;
} {
  const { customers, orders, orderLines } = params;

  const linesByOrder = new Map<
    string,
    Array<{ priceCents: number; qty: number; customFeeCents: number }>
  >();
  for (const line of orderLines) {
    const arr = linesByOrder.get(line.orderId) ?? [];
    arr.push(line);
    linesByOrder.set(line.orderId, arr);
  }

  const existingIds = new Set(customers.map((c) => c.id));
  const statsByCustomer = new Map<
    string,
    {
      orderCount: number;
      paidSpentCents: number;
      lastOrderDate: string | null;
      recentOrders: CustomerDirectoryStatOrder[];
    }
  >();

  let unlinkedOrderCount = 0;

  const activeOrders = [...orders]
    .filter((o) => !o.deletedAt)
    .sort((a, b) => b.orderDate.localeCompare(a.orderDate));

  for (const order of activeOrders) {
    const linkedId =
      order.customerId && existingIds.has(order.customerId)
        ? order.customerId
        : null;

    if (!linkedId) {
      if (
        normalizeInstagramHandle(order.ig) ||
        normalizePhoneDigits(order.phone)
      ) {
        unlinkedOrderCount += 1;
      }
      continue;
    }

    if (order.status === "CANCELLED" || order.status === "REJECTED") {
      continue;
    }

    const lines = linesByOrder.get(order.id) ?? [];
    const totalCents = computeOrderTotalCents({
      shippingCents: order.shippingCents,
      discountCents: order.discountCents,
      lines,
    });

    const entry = statsByCustomer.get(linkedId) ?? {
      orderCount: 0,
      paidSpentCents: 0,
      lastOrderDate: null,
      recentOrders: [],
    };

    entry.orderCount += 1;
    if (order.status === "APPROVED" || order.status === "SHIPPED") {
      entry.paidSpentCents += totalCents;
    }
    if (!entry.lastOrderDate || order.orderDate > entry.lastOrderDate) {
      entry.lastOrderDate = order.orderDate;
    }
    if (entry.recentOrders.length < 3) {
      entry.recentOrders.push({
        id: order.id,
        code: order.code,
        orderDate: order.orderDate,
        status: order.status,
        totalCents,
      });
    }

    statsByCustomer.set(linkedId, entry);
  }

  const enriched = customers.map((c) => {
    const s = statsByCustomer.get(c.id);
    return {
      ...c,
      orderCount: s?.orderCount ?? 0,
      paidSpentCents: s?.paidSpentCents ?? 0,
      lastOrderDate: s?.lastOrderDate ?? null,
      recentOrders: s?.recentOrders ?? [],
    };
  });

  return {
    customers: enriched,
    unlinkedOrderCount,
  };
}
