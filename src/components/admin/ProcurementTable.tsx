"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronDown,
  Factory,
  Gem,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  updateProcurementBatchAction,
  updateProcurementBoughtAction,
} from "@/app/admin/actions";
import { COST_CURRENCIES, formatCost } from "@/lib/format";
import { hapticError, hapticSuccess, hapticTap, hapticWarning } from "@/lib/haptics";
import type { ProcurementGroup } from "@/lib/admin-queries";
import { ImageLightbox } from "./ImageLightbox";
import { useLocale } from "./LocaleProvider";
import { MotionButton } from "./MotionButton";

export function ProcurementTable({
  groups,
  includePending,
}: {
  groups: ProcurementGroup[];
  includePending: boolean;
}) {
  const router = useRouter();
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState("ALL");
  const [onlyRemaining, setOnlyRemaining] = useState(true);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [enlarged, setEnlarged] = useState<{
    src: string;
    title: string;
    subtitle?: string;
  } | null>(null);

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

  function toggleExpanded(key: string) {
    hapticTap();
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleScopeChange(nextIncludePending: boolean) {
    hapticTap();
    router.push(
      nextIncludePending
        ? "/admin/procurement?includePending=1"
        : "/admin/procurement"
    );
  }

  function setLineBought(lineId: string, bought: number) {
    setActionError(null);
    startTransition(async () => {
      try {
        await updateProcurementBoughtAction({ lineId, bought });
        if (bought > 0) hapticSuccess();
        else hapticWarning();
      } catch (err) {
        hapticError();
        setActionError(
          err instanceof Error ? err.message : "Unable to update procurement status."
        );
      }
    });
  }

  function markGroupAllOrdered(group: ProcurementGroup) {
    const updates = group.lines
      .filter((l) => l.bought < l.qty)
      .map((l) => ({ lineId: l.lineId, bought: l.qty }));
    if (updates.length === 0) return;
    setActionError(null);
    startTransition(async () => {
      try {
        await updateProcurementBatchAction(updates);
        hapticSuccess();
      } catch (err) {
        hapticError();
        setActionError(
          err instanceof Error ? err.message : "Unable to mark items as ordered."
        );
      }
    });
  }

  function markGroupNotOrdered(group: ProcurementGroup) {
    const updates = group.lines
      .filter((l) => l.bought > 0)
      .map((l) => ({ lineId: l.lineId, bought: 0 }));
    if (updates.length === 0) return;
    setActionError(null);
    startTransition(async () => {
      try {
        await updateProcurementBatchAction(updates);
        hapticWarning();
      } catch (err) {
        hapticError();
        setActionError(
          err instanceof Error ? err.message : "Unable to reset ordered items."
        );
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Unified Search & Filter Bar (with Order Scope cleanly inside) */}
      <div className="space-y-2.5 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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

          <select
            value={includePending ? "ALL" : "APPROVED"}
            onChange={(e) => handleScopeChange(e.target.value === "ALL")}
            aria-label={t.procurement.includePending}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700"
          >
            <option value="APPROVED">{t.procurement.approvedOnly}</option>
            <option value="ALL">{t.procurement.showingAll}</option>
          </select>
        </div>

        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              hapticTap();
              setOnlyRemaining(true);
            }}
            className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
              onlyRemaining
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {t.procurement.onlyRemaining}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              hapticTap();
              setOnlyRemaining(false);
            }}
            className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
              !onlyRemaining
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {t.procurement.showAllItems}
          </motion.button>
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {actionError}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
          <Factory className="mx-auto mb-2 h-8 w-8 text-zinc-400" />
          <p className="text-sm font-medium text-zinc-700">
            {t.procurement.empty}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((group) => {
            const expanded = Boolean(expandedKeys[group.key]);
            return (
              <article
                key={group.key}
                className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm"
              >
                <div className="space-y-3 p-4">
                  {/* Row 1: Photo + Product/Variant & Remaining Count */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
                        {group.photoKey ? (
                          <button
                            type="button"
                            onClick={() => {
                              hapticTap();
                              setEnlarged({
                                src: `/api/admin/products/photo?key=${encodeURIComponent(group.photoKey!)}`,
                                title: group.spec
                                  ? `${group.name} · ${group.spec}`
                                  : group.name,
                                subtitle: group.supplier || undefined,
                              });
                            }}
                            aria-label={`Enlarge ${group.name} photo`}
                            className="h-full w-full cursor-zoom-in transition hover:opacity-90 active:scale-95"
                          >
                            <img
                              src={`/api/admin/products/photo?key=${encodeURIComponent(group.photoKey)}`}
                              alt={group.name}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ) : (
                          <Gem className="h-4 w-4 text-zinc-300" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold text-zinc-900 sm:text-base">
                          {group.name}
                        </h3>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                          {group.spec && <span>{group.spec}</span>}
                          {group.ringSize && (
                            <span className="shrink-0 whitespace-nowrap rounded-md bg-zinc-100 px-1.5 py-0.5 font-medium text-zinc-700">
                              #{group.ringSize}
                            </span>
                          )}
                          {group.customSize && (
                            <span className="shrink-0 whitespace-nowrap rounded-md bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800">
                              {group.customSize}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-bold ${
                        group.toOrderQty > 0
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {group.toOrderQty > 0
                        ? `${t.procurement.needToOrder} ${group.toOrderQty}`
                        : t.procurement.fullyOrdered}
                    </span>
                  </div>

                  {/* Row 2: Supplier/Cost + Order Disclosure & Primary Action */}
                  <div className="flex items-center justify-between gap-2 border-t border-zinc-100 pt-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs text-zinc-500">
                        <strong className="text-zinc-800">
                          {formatCost(group.costCents, group.costCurrency)}
                        </strong>
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleExpanded(group.key)}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900"
                      >
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${
                            expanded ? "rotate-180" : ""
                          }`}
                        />
                        <span>
                          {group.lines.length} {t.procurement.ordersLabel} (
                          {group.boughtQty}/{group.totalQty})
                        </span>
                      </button>
                    </div>

                    {group.toOrderQty > 0 ? (
                      <MotionButton
                        type="button"
                        variant="primary"
                        haptic="none"
                        disabled={isPending}
                        onClick={() => markGroupAllOrdered(group)}
                        className="shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold"
                      >
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        {t.procurement.markAllOrdered}
                      </MotionButton>
                    ) : group.boughtQty > 0 ? (
                      <MotionButton
                        type="button"
                        variant="secondary"
                        haptic="none"
                        disabled={isPending}
                        onClick={() => markGroupNotOrdered(group)}
                        className="shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                        {t.procurement.markNotOrdered}
                      </MotionButton>
                    ) : null}
                  </div>
                </div>

                {/* Collapsible Per-Order Breakdown */}
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden border-t border-zinc-100 bg-zinc-50/70"
                    >
                      <div className="divide-y divide-zinc-100 px-4 py-1">
                        {group.lines.map((line) => {
                          const remaining = Math.max(0, line.qty - line.bought);
                          return (
                            <div
                              key={line.lineId}
                              className="flex items-center justify-between gap-2 py-2.5 text-xs"
                            >
                              <div className="min-w-0 truncate text-zinc-600">
                                <span className="font-semibold text-zinc-900">
                                  {line.orderCode}
                                </span>{" "}
                                · {line.customerName}
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="text-zinc-500">
                                  {line.bought}/{line.qty}
                                </span>
                                {remaining > 0 ? (
                                  <MotionButton
                                    type="button"
                                    variant="secondary"
                                    haptic="none"
                                    disabled={isPending}
                                    onClick={() =>
                                      setLineBought(line.lineId, line.qty)
                                    }
                                    className="rounded-lg px-2.5 py-1 text-xs font-medium"
                                  >
                                    {t.procurement.markOrdered}
                                  </MotionButton>
                                ) : (
                                  <span className="shrink-0 whitespace-nowrap rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                                    {t.procurement.done}
                                  </span>
                                )}
                                {line.bought > 0 && (
                                  <MotionButton
                                    type="button"
                                    variant="secondary"
                                    haptic="none"
                                    disabled={isPending}
                                    onClick={() =>
                                      setLineBought(line.lineId, 0)
                                    }
                                    className="rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-600"
                                  >
                                    <RotateCcw className="h-3 w-3 shrink-0" />
                                    {t.procurement.markNotOrdered}
                                  </MotionButton>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </article>
            );
          })}
        </div>
      )}
      <ImageLightbox image={enlarged} onClose={() => setEnlarged(null)} />
    </div>
  );
}
