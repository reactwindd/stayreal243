"use client";

import { useTransition } from "react";
import { Check, Factory } from "lucide-react";
import { updateProcurementBoughtAction } from "@/app/admin/actions";
import { formatCost } from "@/lib/format";
import type { ProcurementGroup } from "@/lib/admin-queries";
import { useLocale } from "./LocaleProvider";

export function ProcurementTable({
  groups,
}: {
  groups: ProcurementGroup[];
}) {
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();

  function markLineOrdered(lineId: string, qty: number) {
    startTransition(async () => {
      await updateProcurementBoughtAction({ lineId, bought: qty });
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
    });
  }

  if (groups.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
        <Factory className="mx-auto mb-2 h-8 w-8 text-zinc-400" />
        <p className="text-sm font-medium text-zinc-700">
          {t.procurement.empty}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <article
          key={group.key}
          className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-zinc-900">
                  {group.name} · {group.spec}
                </h3>
                {group.ringSize && (
                  <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                    Size {group.ringSize}
                  </span>
                )}
                {group.customSize && (
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                    Custom: {group.customSize}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Factory / Supplier: {group.supplier || "Unspecified"} · Unit
                Cost:{" "}
                <strong className="text-zinc-800">
                  {formatCost(group.costCents, group.costCurrency)}
                </strong>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs text-zinc-500">
                  Ordered {group.boughtQty} / {group.totalQty}
                </p>
                <p
                  className={`text-lg font-bold ${
                    group.toOrderQty > 0 ? "text-amber-700" : "text-emerald-700"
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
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
                      {line.bought}/{line.qty} ordered
                    </span>
                    {remaining > 0 ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => markLineOrdered(line.lineId, line.qty)}
                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-50"
                      >
                        Mark {line.qty} Ordered
                      </button>
                    ) : (
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                        Done
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      ))}
    </div>
  );
}
