"use client";

import { useLocale } from "@/components/admin/LocaleProvider";
import { formatMYR } from "@/lib/format";

export function PriceLabel({
  minCents,
  maxCents,
  priceClassName = "text-sm font-bold tabular-nums text-zinc-900 sm:text-base",
  suffixClassName = "text-[11px] font-medium text-zinc-500",
}: {
  minCents: number;
  maxCents: number;
  priceClassName?: string;
  suffixClassName?: string;
}) {
  const { locale, t } = useLocale();
  const hasRange = maxCents > minCents;
  const formatted = formatMYR(minCents);

  if (!hasRange) {
    return <span className={priceClassName}>{formatted}</span>;
  }

  return locale === "zh" ? (
    <span className="inline-flex flex-wrap items-baseline gap-1">
      <span className={priceClassName}>{formatted}</span>
      <span className={suffixClassName}>{t.store.fromPrice}</span>
    </span>
  ) : (
    <span className="inline-flex flex-wrap items-baseline gap-1">
      <span className={suffixClassName}>{t.store.fromPrice}</span>
      <span className={priceClassName}>{formatted}</span>
    </span>
  );
}
