"use client";

import Link from "next/link";
import { Gem, ShoppingCart } from "lucide-react";
import { LanguageToggle, useLocale } from "@/components/admin/LocaleProvider";
import { hapticTap } from "@/lib/haptics";
import { useStoreCart } from "./StoreCartProvider";

export function StoreHeader({ brandName }: { brandName: string }) {
  const { t } = useLocale();
  const { itemCount, setDrawerOpen } = useStoreCart();

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-[#f8f7f4]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white">
            <Gem className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-base font-semibold tracking-tight text-zinc-900">
              {brandName}
            </span>
            <span className="hidden text-[11px] text-zinc-500 sm:block">
              {t.store.tagline}
            </span>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link
            href="/"
            className="hidden shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-900 sm:inline-flex"
          >
            {t.store.catalogLink}
          </Link>

          <LanguageToggle />

          <button
            type="button"
            onClick={() => {
              hapticTap();
              setDrawerOpen(true);
            }}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-900 bg-zinc-900 px-3 text-xs font-medium text-white shadow-xs transition hover:bg-zinc-800"
          >
            <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
            <span>{t.store.cartBtn}</span>
            {itemCount > 0 && (
              <span className="inline-flex h-4.5 min-w-[1.125rem] items-center justify-center rounded-full bg-white px-1 text-[11px] font-bold leading-none tabular-nums text-zinc-900">
                {itemCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
