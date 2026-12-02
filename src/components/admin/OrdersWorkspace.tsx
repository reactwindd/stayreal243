"use client";

import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { motion } from "motion/react";
import { Gem, Printer, Search } from "lucide-react";
import { formatMYR, ORDER_STATUS_META } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import { ImageLightbox } from "./ImageLightbox";
import { useLocale } from "./LocaleProvider";
import { MotionButton } from "./MotionButton";
import {
  AdminOrderRecord,
  OrderInspectionDrawer,
} from "./OrderInspectionDrawer";
import {
  PrintableOrderInvoice,
  type PrintableStoreInfo,
} from "./PrintableOrderInvoice";

export function OrdersWorkspace({
  orders,
  store = null,
}: {
  orders: AdminOrderRecord[];
  store?: PrintableStoreInfo | null;
}) {
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [regionFilter, setRegionFilter] = useState<string>("ALL");
  const [receiptFilter, setReceiptFilter] = useState<string>("ALL");
  const [selectedOrder, setSelectedOrder] =
    useState<AdminOrderRecord | null>(null);
  const [printingOrder, setPrintingOrder] =
    useState<AdminOrderRecord | null>(null);
  const [enlargedImage, setEnlargedImage] = useState<{
    src: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  function handlePrintOrder(order: AdminOrderRecord) {
    hapticTap();
    flushSync(() => {
      setPrintingOrder(order);
    });
    window.print();
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "ALL" && order.status !== statusFilter) return false;
      if (regionFilter !== "ALL" && order.shippingRegion !== regionFilter)
        return false;
      if (receiptFilter === "UPLOADED" && !order.receiptKey) return false;
      if (receiptFilter === "MISSING" && order.receiptKey) return false;
      if (!q) return true;
      return [order.code, order.customerName, order.ig, order.phone, order.batch]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [orders, query, statusFilter, regionFilter, receiptFilter]);

  return (
    <>
      <div className="space-y-4 print:hidden">
      <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="relative sm:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.orders.searchPlaceholder}
              className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-zinc-900"
            />
          </div>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label={t.orders.allRegions}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700"
          >
            <option value="ALL">{t.orders.allRegions}</option>
            <option value="WEST_MY">{t.orders.westMyShort}</option>
            <option value="EAST_MY">{t.orders.eastMyShort}</option>
          </select>

          <select
            value={receiptFilter}
            onChange={(e) => setReceiptFilter(e.target.value)}
            aria-label={t.orders.allReceipts}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700"
          >
            <option value="ALL">{t.orders.allReceipts}</option>
            <option value="UPLOADED">{t.orders.uploaded}</option>
            <option value="MISSING">{t.orders.missing}</option>
          </select>
        </div>

        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {(["ALL", "PENDING", "APPROVED", "SHIPPED", "REJECTED"] as const).map(
            (key) => (
              <motion.button
                key={key}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  hapticTap();
                  setStatusFilter(key);
                }}
                className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  statusFilter === key
                    ? "bg-zinc-900 text-white shadow-xs"
                    : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                {key === "ALL" ? t.orders.allOrders : t.status[key]}
              </motion.button>
            )
          )}
        </div>
      </div>

      {/* Mobile-First Order Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
            {t.orders.empty}
          </div>
        ) : (
          filtered.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            return (
              <article
                key={order.id}
                className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-zinc-900">{order.code}</p>
                    <p className="text-xs text-zinc-500">
                      {order.orderDate}
                      {order.batch ? ` · ${order.batch}` : ""}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                  >
                    {t.status[order.status]}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-zinc-900">
                      {order.customerName}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      {order.ig
                        ? `@${order.ig.replace(/^@/, "")}`
                        : order.phone || "—"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-zinc-900">
                      {formatMYR(order.totalCents)}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {order.receiptKey ? t.orders.uploaded : t.orders.missing}
                    </p>
                  </div>
                </div>

                {/* Ordered Product Images & Variant Info */}
                {order.lines.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-zinc-100 bg-zinc-50/70 p-2.5">
                    {order.lines.slice(0, 2).map((line) => (
                      <div
                        key={line.id}
                        className="flex items-center gap-2.5 text-xs"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-white">
                          {line.photoKey ? (
                            <button
                              type="button"
                              onClick={() => {
                                hapticTap();
                                setEnlargedImage({
                                  src: `/api/admin/products/photo?key=${encodeURIComponent(line.photoKey!)}`,
                                  title: `${line.name} · ${line.spec}`,
                                  subtitle: `× ${line.qty}`,
                                });
                              }}
                              aria-label={`Enlarge ${line.name} photo`}
                              className="h-full w-full cursor-zoom-in transition hover:opacity-90 active:scale-95"
                            >
                              <img
                                src={`/api/admin/products/photo?key=${encodeURIComponent(line.photoKey)}`}
                                alt={line.name}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ) : (
                            <Gem className="h-3.5 w-3.5 text-zinc-300" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-zinc-900">
                            {line.name} · {line.spec} × {line.qty}
                          </p>
                          {(line.ringSize ||
                            line.customSize ||
                            line.customColor) && (
                            <p className="truncate text-[11px] text-zinc-500">
                              {[
                                line.ringSize ? `#${line.ringSize}` : "",
                                line.customSize,
                                line.customColor,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    {order.lines.length > 2 && (
                      <p className="pl-11 text-[11px] font-medium text-zinc-500">
                        +{order.lines.length - 2} more
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <MotionButton
                    type="button"
                    variant="primary"
                    onClick={() => setSelectedOrder(order)}
                    className="flex-1 rounded-xl py-2.5 text-sm font-medium"
                  >
                    {t.orders.inspect}
                  </MotionButton>
                  <MotionButton
                    type="button"
                    variant="secondary"
                    haptic="none"
                    onClick={() => handlePrintOrder(order)}
                    aria-label={t.drawer.printInvoice}
                    className="shrink-0 rounded-xl px-3 py-2.5 text-sm font-medium"
                  >
                    <Printer className="h-4 w-4" />
                  </MotionButton>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Desktop Miller's Law: 6 chunked, scannable columns (>= md) */}
      <div className="hidden overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3.5">{t.orders.colOrder}</th>
                <th className="px-4 py-3.5">{t.orders.colCustomer}</th>
                <th className="px-4 py-3.5">{t.orders.colTotal}</th>
                <th className="px-4 py-3.5">{t.orders.colReceipt}</th>
                <th className="px-4 py-3.5">{t.orders.colStatus}</th>
                <th className="px-4 py-3.5 text-right">{t.orders.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-zinc-500"
                  >
                    {t.orders.empty}
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  return (
                    <tr key={order.id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          {order.lines[0]?.photoKey ? (
                            <button
                              type="button"
                              onClick={() => {
                                hapticTap();
                                setEnlargedImage({
                                  src: `/api/admin/products/photo?key=${encodeURIComponent(order.lines[0].photoKey!)}`,
                                  title: `${order.lines[0].name} · ${order.lines[0].spec}`,
                                  subtitle: `× ${order.lines[0].qty}`,
                                });
                              }}
                              aria-label={`Enlarge ${order.lines[0].name} photo`}
                              className="h-9 w-9 shrink-0 cursor-zoom-in overflow-hidden rounded-lg border border-zinc-200 transition hover:opacity-90 active:scale-95"
                            >
                              <img
                                src={`/api/admin/products/photo?key=${encodeURIComponent(order.lines[0].photoKey)}`}
                                alt={order.lines[0].name}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50">
                              <Gem className="h-3.5 w-3.5 text-zinc-300" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-zinc-900">
                              {order.code}
                            </p>
                            <p className="max-w-[200px] truncate text-xs text-zinc-500">
                              {order.lines[0]
                                ? `${order.lines[0].name} · ${order.lines[0].spec}`
                                : order.orderDate}
                              {order.lines.length > 1
                                ? ` +${order.lines.length - 1}`
                                : ""}
                            </p>
                            <p className="text-[11px] text-zinc-400">
                              {order.orderDate}
                              {order.batch ? ` · ${order.batch}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-zinc-900">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {order.ig ? `@${order.ig.replace(/^@/, "")}` : order.phone || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-zinc-900">
                        {formatMYR(order.totalCents)}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {order.receiptKey ? (
                          <span className="inline-flex whitespace-nowrap rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-700">
                            {t.orders.uploaded}
                          </span>
                        ) : (
                          <span className="inline-flex whitespace-nowrap rounded-md bg-zinc-100 px-2 py-1 text-zinc-500">
                            {t.orders.missing}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                        >
                          {t.status[order.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <MotionButton
                            type="button"
                            variant="secondary"
                            haptic="none"
                            onClick={() => handlePrintOrder(order)}
                            aria-label={t.drawer.printInvoice}
                            title={t.drawer.printInvoice}
                            className="rounded-lg p-1.5"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </MotionButton>
                          <MotionButton
                            type="button"
                            variant="primary"
                            onClick={() => setSelectedOrder(order)}
                            className="rounded-lg px-3 py-1.5 text-xs font-medium"
                          >
                            {t.orders.inspect}
                          </MotionButton>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <OrderInspectionDrawer
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onPrint={handlePrintOrder}
      />

      <ImageLightbox
        image={enlargedImage}
        onClose={() => setEnlargedImage(null)}
        zIndexClass="z-[60]"
      />
      </div>

      <PrintableOrderInvoice order={printingOrder} store={store} />
    </>
  );
}
