"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { RING_SIZES } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import { useLocale } from "./LocaleProvider";

export function SizeOptionsEditor({
  sizes,
  allowOther,
  onChangeSizes,
  onChangeAllowOther,
}: {
  sizes: string[];
  allowOther: boolean;
  onChangeSizes: (next: string[]) => void;
  onChangeAllowOther: (next: boolean) => void;
}) {
  const { t } = useLocale();
  const [draft, setDraft] = useState("");

  function addCustomSize() {
    const clean = draft.trim();
    if (!clean) return;
    hapticTap();
    if (!sizes.includes(clean)) {
      onChangeSizes([...sizes, clean]);
    }
    setDraft("");
  }

  function removeSize(value: string) {
    hapticTap();
    onChangeSizes(sizes.filter((s) => s !== value));
  }

  function applyRingPreset() {
    hapticTap();
    const merged = Array.from(new Set([...sizes, ...RING_SIZES]));
    onChangeSizes(merged);
  }

  function clearSizes() {
    hapticTap();
    onChangeSizes([]);
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-700">
          {t.products.sizeOptionsLabel}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={applyRingPreset}
            className="whitespace-nowrap rounded-lg border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
          >
            {t.products.presetRing1122}
          </button>
          {sizes.length > 0 && (
            <button
              type="button"
              onClick={clearSizes}
              className="whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-100"
            >
              {t.products.clearSizes}
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustomSize();
            }
          }}
          placeholder={t.products.sizeInputPlaceholder}
          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={addCustomSize}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          <Plus className="h-3.5 w-3.5" />
          {t.products.addSizeBtn}
        </button>
      </div>

      {sizes.length === 0 ? (
        <p className="text-[11px] text-zinc-500">{t.products.noSizesHint}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {sizes.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => removeSize(s)}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              <span>{s}</span>
              <X className="h-3 w-3 text-zinc-400" />
            </button>
          ))}
        </div>
      )}

      <label className="inline-flex items-center gap-2 pt-0.5 text-xs text-zinc-700">
        <input
          type="checkbox"
          checked={allowOther}
          onChange={(e) => onChangeAllowOther(e.target.checked)}
        />
        <span>{t.products.fields.ringCustom}</span>
      </label>
    </div>
  );
}
