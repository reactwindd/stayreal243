"use client";

import { formatMYR } from "@/lib/format";
import { useLocale } from "./LocaleProvider";
import type { AdminOrderRecord } from "./OrderInspectionDrawer";

export interface PrintableStoreInfo {
  brandName: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountHolder: string;
  refundPolicyText: string;
}

const DEFAULT_STORE: PrintableStoreInfo = {
  brandName: "stayreal243",
  bankName: "",
  bankAccountNo: "",
  bankAccountHolder: "",
  refundPolicyText:
    "All orders are made-to-order / just-in-time from our partner factories and are strictly non-refundable once payment is verified.",
};

export function PrintableOrderInvoice({
  order,
  store,
}: {
  order: AdminOrderRecord | null;
  store?: PrintableStoreInfo | null;
}) {
  const { t } = useLocale();
  if (!order) return null;

  const s = store ?? DEFAULT_STORE;
  const itemsSubtotalCents = order.lines.reduce(
    (sum, line) => sum + line.priceCents * line.qty + line.customFeeCents,
    0
  );
  const regionLabel =
    order.shippingRegion === "EAST_MY"
      ? t.orders.eastMyShort
      : t.orders.westMyShort;

  return (
    <section
      id="stayreal-print-invoice"
      aria-label={t.invoice.documentTitle}
      className="hidden bg-white text-zinc-900 print:block"
    >
      <div className="mx-auto max-w-3xl space-y-6 p-2">
        {/* Header */}
        <div className="flex items-start justify-between gap-6 border-b-2 border-zinc-900 pb-5">
          <div>
            <p className="text-2xl font-bold tracking-tight text-zinc-900">
              {s.brandName}
            </p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-zinc-500">
              {t.invoice.documentTitle}
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="text-sm font-bold text-zinc-900">{order.code}</p>
            <p className="mt-1 text-zinc-600">
              {t.invoice.dateLabel}: {order.orderDate}
            </p>
            <p className="mt-0.5 font-medium text-zinc-800">
              {t.invoice.statusLabel}: {t.status[order.status]}
            </p>
            {order.tracking && (
              <p className="mt-0.5 text-zinc-600">
                {t.invoice.trackingLabel}: {order.tracking}
              </p>
            )}
          </div>
        </div>

        {/* Customer & Shipping Block */}
        <div className="grid grid-cols-2 gap-6 rounded-xl border border-zinc-200 p-4 text-xs">
          <div className="space-y-1">
            <p className="font-semibold uppercase tracking-wide text-zinc-500">
              {t.invoice.billedTo}
            </p>
            <p className="text-sm font-bold text-zinc-900">
              {order.customerName}
            </p>
            {order.ig && (
              <p className="text-zinc-600">
                Instagram: @{order.ig.replace(/^@/, "")}
              </p>
            )}
            {order.phone && (
              <p className="text-zinc-600">
                {t.invoice.phoneLabel}: {order.phone}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <p className="font-semibold uppercase tracking-wide text-zinc-500">
              {t.invoice.shipTo}
            </p>
            <p className="font-medium text-zinc-800">{regionLabel}</p>
            <p className="whitespace-pre-line leading-relaxed text-zinc-600">
              {order.address || "—"}
            </p>
          </div>
        </div>

        {/* Line Items Table (No internal factory costs shown) */}
        <div className="overflow-hidden rounded-xl border border-zinc-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-600">
                <th className="px-3.5 py-2.5 font-semibold">#</th>
                <th className="px-3.5 py-2.5 font-semibold">
                  {t.invoice.colItem}
                </th>
                <th className="px-3.5 py-2.5 text-right font-semibold">
                  {t.invoice.colQty}
                </th>
                <th className="px-3.5 py-2.5 text-right font-semibold">
                  {t.invoice.colUnitPrice}
                </th>
                <th className="px-3.5 py-2.5 text-right font-semibold">
                  {t.invoice.colAmount}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {order.lines.map((line, idx) => {
                const lineAmountCents =
                  line.priceCents * line.qty + line.customFeeCents;
                const detailParts = [
                  line.spec,
                  line.ringSize ? `#${line.ringSize}` : "",
                  line.customSize,
                  line.customColor,
                ].filter(Boolean);

                return (
                  <tr key={line.id}>
                    <td className="px-3.5 py-3 align-top tabular-nums text-zinc-500">
                      {idx + 1}
                    </td>
                    <td className="px-3.5 py-3 align-top">
                      <p className="font-semibold text-zinc-900">{line.name}</p>
                      {detailParts.length > 0 && (
                        <p className="mt-0.5 text-[11px] text-zinc-600">
                          {detailParts.join(" · ")}
                        </p>
                      )}
                      {line.customFeeCents > 0 && (
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {t.invoice.customFeeNote}: +
                          {formatMYR(line.customFeeCents)}
                        </p>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right align-top tabular-nums text-zinc-700">
                      {line.qty}
                    </td>
                    <td className="px-3.5 py-3 text-right align-top tabular-nums text-zinc-700">
                      {formatMYR(line.priceCents)}
                    </td>
                    <td className="px-3.5 py-3 text-right align-top font-semibold tabular-nums text-zinc-900">
                      {formatMYR(lineAmountCents)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals & Payment Details */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="space-y-1.5 rounded-xl border border-zinc-200 p-4 text-xs text-zinc-600">
            <p className="font-semibold uppercase tracking-wide text-zinc-500">
              {t.invoice.paymentInfo}
            </p>
            {s.bankName || s.bankAccountNo || s.bankAccountHolder ? (
              <div className="space-y-0.5 pt-1">
                {s.bankName && (
                  <p>
                    <span className="font-medium text-zinc-800">
                      {s.bankName}
                    </span>
                  </p>
                )}
                {s.bankAccountNo && (
                  <p className="font-mono text-zinc-900">{s.bankAccountNo}</p>
                )}
                {s.bankAccountHolder && <p>{s.bankAccountHolder}</p>}
              </div>
            ) : (
              <p className="pt-1 text-zinc-500">
                {order.receiptKey ? t.invoice.receiptOnFile : "DuitNow / Transfer"}
              </p>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-zinc-200 p-4 text-xs">
            <div className="flex justify-between text-zinc-600">
              <span>{t.invoice.subtotalLabel}</span>
              <span className="tabular-nums">
                {formatMYR(itemsSubtotalCents)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>{t.invoice.shippingLabel}</span>
              <span className="tabular-nums">
                {order.shippingCents === 0
                  ? t.manualOrder.receiptFree
                  : formatMYR(order.shippingCents)}
              </span>
            </div>
            {order.discountCents > 0 && (
              <div className="flex justify-between text-zinc-700">
                <span>{t.invoice.discountLabel}</span>
                <span className="tabular-nums">
                  -{formatMYR(order.discountCents)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-bold text-zinc-900">
              <span>{t.invoice.totalLabel}</span>
              <span className="tabular-nums">{formatMYR(order.totalCents)}</span>
            </div>
          </div>
        </div>

        {/* Policy & Footer Note */}
        <div className="border-t border-zinc-200 pt-4 text-[11px] leading-relaxed text-zinc-500">
          <p>{s.refundPolicyText}</p>
          <p className="mt-2 font-medium text-zinc-700">
            {t.invoice.thankYou} {s.brandName}
          </p>
        </div>
      </div>
    </section>
  );
}
