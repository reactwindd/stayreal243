export const COST_CURRENCIES = ["CNY", "KRW", "MYR"] as const;
export type CostCurrency = (typeof COST_CURRENCIES)[number] | string;

export const RING_SIZES = Array.from({ length: 12 }, (_, i) => String(i + 11));
export const CARAT_PRESETS = ["50分", "1ct", "2ct", "3ct", "5ct"] as const;

export function todayMY(): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date());
}

export function formatMYR(cents: number): string {
  return `RM ${(cents / 100).toLocaleString("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCost(cents: number, currency = "CNY"): string {
  const label = currency === "CNY" ? "RMB" : currency;
  const decimals = currency === "KRW" ? 0 : 2;
  const value = cents / 100;
  return `${label} ${value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function toCents(input: number | string): number {
  const parsed = typeof input === "string" ? Number(input) : input;
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

export function computeOrderTotalCents(order: {
  shippingCents: number;
  discountCents: number;
  lines: Array<{ priceCents: number; qty: number; customFeeCents: number }>;
}): number {
  const subtotal = order.lines.reduce(
    (sum, line) => sum + line.priceCents * line.qty + line.customFeeCents,
    0
  );
  return Math.max(0, subtotal + order.shippingCents - order.discountCents);
}

export const ORDER_STATUS_META = {
  PENDING: {
    label: "Pending Review",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
  APPROVED: {
    label: "Approved (To Ship)",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  SHIPPED: {
    label: "Shipped",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
  },
  REJECTED: {
    label: "Receipt Rejected",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClass: "bg-zinc-100 text-zinc-600 border-zinc-200",
  },
} as const;
