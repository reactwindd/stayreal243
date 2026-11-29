"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import { useLocale } from "@/components/admin/LocaleProvider";
import { CartItemsView } from "./CartDrawer";
import { useStoreCart } from "./StoreCartProvider";

export function CartPageClient() {
  const { t } = useLocale();
  const { syncCart, itemCount } = useStoreCart();

  useEffect(() => {
    void syncCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 transition hover:text-zinc-900"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.store.backToCatalog}
          </Link>
          <h1 className="mt-2 flex items-center gap-2.5 text-2xl font-semibold tracking-tight text-zinc-900">
            <ShoppingCart className="h-5 w-5" />
            {t.store.cartTitle}
            {itemCount > 0 && (
              <span className="rounded-full bg-zinc-200 px-2.5 py-0.5 text-xs font-medium text-zinc-800">
                {itemCount}
              </span>
            )}
          </h1>
        </div>
      </div>

      <CartItemsView />
    </div>
  );
}
