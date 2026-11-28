"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { formatMYR, ORDER_STATUS_META } from "@/lib/format";
import { useLocale } from "./LocaleProvider";
import {
  AdminOrderRecord,
  OrderInspectionDrawer,
} from "./OrderInspectionDrawer";

export function OrdersWorkspace({ orders }: { orders: AdminOrderRecord[] }) {
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedOrder, setSelectedOrder] =
    useState<AdminOrderRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "ALL" && order.status !== statusFilter) return false;
      if (!q) return true;
      return [order.code, order.customerName, order.ig, order.phone, order.batch]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [orders, query, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.orders.searchPlaceholder}
            className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-zinc-900"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(["ALL", "PENDING", "APPROVED", "SHIPPED", "REJECTED"] as const).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-xl px-3 py-2 text-xs font-medium transition ${
                  statusFilter === key
                    ? "bg-zinc-900 text-white"
                    : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                {key === "ALL" ? t.orders.allOrders : t.status[key]}
              </button>
            )
          )}
        </div>
      </div>

      {/* Miller's Law: 6 chunked, scannable columns */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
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
                        <p className="font-semibold text-zinc-900">
                          {order.code}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {order.orderDate}
                          {order.batch ? ` · ${order.batch}` : ""}
                        </p>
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
                          <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-700">
                            {t.orders.uploaded}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-1 text-zinc-500">
                            {t.orders.missing}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                        >
                          {t.status[order.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
                        >
                          {t.orders.inspect}
                        </button>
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
      />
    </div>
  );
}
