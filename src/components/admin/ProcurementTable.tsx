"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, Factory, Search } from "lucide-react";
import { updateProcurementBoughtAction } from "@/app/admin/actions";
import { COST_CURRENCIES, formatCost } from "@/lib/format";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import type { ProcurementGroup } from "@/lib/admin-queries";
import { useLocale } from "./LocaleProvider";
import { MotionButton } from "./MotionButton";

export function ProcurementTable({
  groups,
}: {
  groups: ProcurementGroup[];
}) {
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState("ALL");
  const [onlyRemaining, setOnlyRemaining] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter((g) => {
      if (currencyFilter !== "ALL" && g.costCurrency !== currencyFilter)
        return false;
      if (onlyRemaining && g.toOrderQty <= 0) return false;
      if (!q) return true;
      return [g.name, g.spec, g.supplier].join(" ").toLowerCase().includes(q);
    });
  }, [groups, query, currencyFilter, onlyRemaining]);

  function markLineOrdered(lineId: string, qty: number) {
    startTransition(async () => {
      await updateProcurementBoughtAction({ lineId, bought: qty });
      hapticSuccess();
    });
  }

  function markGroupAllOrdered(group: ProcurementGroup) {
    startTransition(async () => {
      for (const line of group.lines) {
        if (line.bought < line.qty) {
          await updateProcurementBoughtAction({
            lineId: line.lineId,
            bought: line.qty,
          });
        }
      }
      hapticSuccess();
    });
  }

  return (
    <div className="space-y-4">
      {/* Search & Workflow Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:grid-cols-3 sm:p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.procurement.searchPlaceholder}
            className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-zinc-900"
          />
        </div>

        <select
          value={currencyFilter}
          onChange={(e) => setCurrencyFilter(e.target.value)}
          aria-label={t.procurement.allCurrencies}
          className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700"
        >
          <option value="ALL">{t.procurement.allCurrencies}</option>
          {COST_CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c === "CNY" ? "RMB (CNY)" : c}
            </option>
          ))}
        </select>

        <MotionButton
          type="button"
          variant={onlyRemaining ? "primary" : "secondary"}
          onClick={() => {
            hapticTap();
            setOnlyRemaining((v) => !v);
          }}
          className="rounded-xl px-3 py-2.5 text-sm font-medium"
        >
          {onlyRemaining
            ? t.procurement.onlyRemaining
            : t.procurement.showAllItems}
        </MotionButton>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
          <Factory className="mx-auto mb-2 h-8 w-8 text-zinc-400" />
          <p className="text-sm font-medium text-zinc-700">
            {t.procurement.empty}
          </p>
        </div>
      ) : (
        filtered.map((group) => (
          <article
            key={group.key}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-zinc-900">
                    {group.name} · {group.spec}
                  </h3>
                  {group.ringSize && (
                    <span className="shrink-0 whitespace-nowrap rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                      Size {group.ringSize}
                    </span>
                  )}
                  {group.customSize && (
                    <span className="shrink-0 whitespace-nowrap rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                      Custom: {group.customSize}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  {group.supplier || "—"} ·{" "}
                  <strong className="text-zinc-800">
                    {formatCost(group.costCents, group.costCurrency)}
                  </strong>
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-xs text-zinc-500">
                    {group.boughtQty} / {group.totalQty}
                  </p>
                  <p
                    className={`text-lg font-bold ${
                      group.toOrderQty > 0
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {group.toOrderQty > 0
                      ? `${t.procurement.needToOrder}: ${group.toOrderQty}`
                      : t.procurement.fullyOrdered}
                  </p>
                </div>
                {group.toOrderQty > 0 && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => markGroupAllOrdered(group)}
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    {t.procurement.markAllOrdered}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 divide-y divide-zinc-100 border-t border-zinc-100 pt-3">
              {group.lines.map((line) => {
                const remaining = Math.max(0, line.qty - line.bought);
                return (
                  <div
                    key={line.lineId}
                    className="flex items-center justify-between py-2 text-xs"
                  >
                    <div className="text-zinc-600">
                      <span className="font-semibold text-zinc-900">
                        {line.orderCode}
                      </span>{" "}
                      · {line.customerName}
                      {line.ig ? ` (@${line.ig.replace(/^@/, "")})` : ""}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-zinc-500">
                        {line.bought}/{line.qty}
                      </span>
                      {remaining > 0 ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => markLineOrdered(line.lineId, line.qty)}
                          className="shrink-0 whitespace-nowrap rounded-lg border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-50"
                        >
                          {t.procurement.markOrdered}
                        </button>
                      ) : (
                        <span className="shrink-0 whitespace-nowrap rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                          {t.procurement.done}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        ))
      )}
    </div>
  );
}
