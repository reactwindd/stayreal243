"use client";

import { Plus, Trash2 } from "lucide-react";
import { CARAT_PRESETS, COST_CURRENCIES } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import { useLocale } from "./LocaleProvider";

export interface CaratDraftRow {
  uid: string;
  label: string;
  costAmount: string;
  priceMYR: string;
}

export function emptyCaratDraft(label = ""): CaratDraftRow {
  return {
    uid: crypto.randomUUID(),
    label,
    costAmount: "0",
    priceMYR: "0",
  };
}

export function CaratOptionsEditor({
  isRing,
  costCurrency,
  onChangeCostCurrency,
  fixedCostAmount,
  onChangeFixedCostAmount,
  fixedPriceMYR,
  onChangeFixedPriceMYR,
  fixedCaratLabel,
  onChangeFixedCaratLabel,
  caratOptions,
  onChangeCaratOptions,
}: {
  isRing: boolean;
  costCurrency: string;
  onChangeCostCurrency: (next: string) => void;
  fixedCostAmount: string;
  onChangeFixedCostAmount: (next: string) => void;
  fixedPriceMYR: string;
  onChangeFixedPriceMYR: (next: string) => void;
  fixedCaratLabel?: string;
  onChangeFixedCaratLabel?: (next: string) => void;
  caratOptions: CaratDraftRow[];
  onChangeCaratOptions: (next: CaratDraftRow[]) => void;
}) {
  const { t } = useLocale();
  const byCarat = isRing && caratOptions.length > 0;

  function addPreset(preset: string) {
    hapticTap();
    if (
      caratOptions.some(
        (c) => c.label.trim().toLowerCase() === preset.toLowerCase()
      )
    ) {
      return;
    }
    onChangeCaratOptions([...caratOptions, emptyCaratDraft(preset)]);
  }

  return (
    <div className="space-y-3">
      {isRing && (
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100/80 p-1">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              if (caratOptions.length > 0) {
                const first = caratOptions[0];
                if (first.costAmount) onChangeFixedCostAmount(first.costAmount);
                if (first.priceMYR) onChangeFixedPriceMYR(first.priceMYR);
                if (first.label && onChangeFixedCaratLabel) {
                  onChangeFixedCaratLabel(first.label);
                }
              }
              onChangeCaratOptions([]);
            }}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              !byCarat
                ? "bg-white text-zinc-900 shadow-sm"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t.products.caratPricingModeFixed}
          </button>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              if (caratOptions.length === 0) {
                onChangeCaratOptions([
                  {
                    uid: crypto.randomUUID(),
                    label: fixedCaratLabel?.trim() || "1ct",
                    costAmount: fixedCostAmount || "0",
                    priceMYR: fixedPriceMYR || "0",
                  },
                ]);
              }
            }}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              byCarat
                ? "bg-white text-zinc-900 shadow-sm"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t.products.caratPricingModeByCarat}
          </button>
        </div>
      )}

      {!byCarat ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {isRing && onChangeFixedCaratLabel && (
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.products.caratLabel}
              </span>
              <input
                value={fixedCaratLabel ?? ""}
                onChange={(e) => onChangeFixedCaratLabel(e.target.value)}
                placeholder={t.products.caratPlaceholder}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
              />
            </label>
          )}
          <div className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              {t.products.fields.costLabel}
            </span>
            <div className="flex gap-2">
              <select
                value={costCurrency}
                onChange={(e) => onChangeCostCurrency(e.target.value)}
                className="rounded-xl border border-zinc-300 bg-white px-2.5 py-2 text-sm font-medium"
              >
                {COST_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c === "CNY" ? "RMB" : c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                value={fixedCostAmount}
                onChange={(e) => onChangeFixedCostAmount(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              {t.products.fields.priceLabel}
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={fixedPriceMYR}
              onChange={(e) => onChangeFixedPriceMYR(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
            />
          </label>
        </div>
      ) : (
        <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-800">
              {t.products.caratTableHeading}
            </span>
            <select
              value={costCurrency}
              onChange={(e) => onChangeCostCurrency(e.target.value)}
              aria-label="Cost Currency"
              className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs font-semibold text-zinc-800"
            >
              {COST_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c === "CNY" ? "RMB (CNY)" : c}
                </option>
              ))}
            </select>
          </div>

          {/* One-tap Carat Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CARAT_PRESETS.map((preset) => {
              const exists = caratOptions.some(
                (c) => c.label.trim().toLowerCase() === preset.toLowerCase()
              );
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={exists}
                  onClick={() => addPreset(preset)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                    exists
                      ? "border-zinc-200 bg-zinc-100 text-zinc-400"
                      : "border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  + {preset}
                </button>
              );
            })}
          </div>

          {/* Column Labels */}
          <div className="grid grid-cols-[1fr_1fr_1fr_28px] gap-2 px-0.5 text-[11px] font-medium text-zinc-500">
            <span>{t.products.caratLabel}</span>
            <span>
              {t.products.caratCostCol} (
              {costCurrency === "CNY" ? "RMB" : costCurrency})
            </span>
            <span>{t.products.caratPriceCol}</span>
            <span />
          </div>

          <div className="space-y-2">
            {caratOptions.map((row) => (
              <div
                key={row.uid}
                className="grid grid-cols-[1fr_1fr_1fr_28px] items-center gap-2"
              >
                <input
                  required
                  value={row.label}
                  onChange={(e) =>
                    onChangeCaratOptions(
                      caratOptions.map((c) =>
                        c.uid === row.uid ? { ...c, label: e.target.value } : c
                      )
                    )
                  }
                  placeholder={t.products.caratPlaceholder}
                  className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={row.costAmount}
                  onChange={(e) =>
                    onChangeCaratOptions(
                      caratOptions.map((c) =>
                        c.uid === row.uid
                          ? { ...c, costAmount: e.target.value }
                          : c
                      )
                    )
                  }
                  className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={row.priceMYR}
                  onChange={(e) =>
                    onChangeCaratOptions(
                      caratOptions.map((c) =>
                        c.uid === row.uid
                          ? { ...c, priceMYR: e.target.value }
                          : c
                      )
                    )
                  }
                  className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    onChangeCaratOptions(
                      caratOptions.filter((c) => c.uid !== row.uid)
                    );
                  }}
                  aria-label={`Remove ${row.label}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              onChangeCaratOptions([...caratOptions, emptyCaratDraft("")]);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.products.addCaratBtn}
          </button>
        </div>
      )}
    </div>
  );
}
