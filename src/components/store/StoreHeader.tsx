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
      <div className="mx-auto grid h-14 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6">
        <div className="justify-self-start">
          <LanguageToggle />
        </div>

        <Link
          href="/"
          className="flex min-w-0 items-center justify-center gap-1.5 justify-self-center sm:gap-2"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white sm:h-8 sm:w-8 sm:rounded-xl">
            <Gem className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </div>
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-zinc-900 sm:text-base">
            {brandName}
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-2 justify-self-end sm:gap-3">
          <Link
            href="/"
            className="hidden shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-900 md:inline-flex"
          >
            {t.store.catalogLink}
          </Link>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              setDrawerOpen(true);
            }}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-900 bg-zinc-900 px-2.5 text-xs font-medium text-white shadow-xs transition hover:bg-zinc-800 sm:h-9 sm:px-3"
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
