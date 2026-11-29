"use client";

import Link from "next/link";
import { Gem, ShoppingBag } from "lucide-react";
import { LanguageToggle, useLocale } from "@/components/admin/LocaleProvider";
import { hapticTap } from "@/lib/haptics";
import { useStoreCart } from "./StoreCartProvider";

export function StoreHeader({ brandName }: { brandName: string }) {
  const { t } = useLocale();
  const { itemCount, setDrawerOpen } = useStoreCart();

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-[#f8f7f4]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 text-white">
            <Gem className="h-4 w-4" />
          </div>
          <div>
            <span className="block text-base font-semibold tracking-tight text-zinc-900">
              {brandName}
            </span>
            <span className="hidden text-[11px] text-zinc-500 sm:block">
              {t.store.tagline}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            href="/"
            className="hidden rounded-xl px-3 py-1.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-900 sm:inline-flex"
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
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-900 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{t.store.cartBtn}</span>
            {itemCount > 0 && (
              <span className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold tabular-nums text-zinc-900">
                {itemCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
