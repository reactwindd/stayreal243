"use client";

import { useLocale } from "@/components/admin/LocaleProvider";
import type { PublicStoreInfo } from "@/lib/store-queries";

export function StoreFooter({ store }: { store: PublicStoreInfo }) {
  const { t } = useLocale();

  return (
    <footer className="mt-16 border-t border-zinc-200 bg-white/70">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-xs text-zinc-600 sm:grid-cols-2 sm:px-6">
        <div>
          <p className="font-semibold text-zinc-900">{store.brandName}</p>
          <p className="mt-1.5 leading-relaxed">{store.refundPolicyText}</p>
        </div>
        <div className="sm:text-right">
          <p className="font-semibold text-zinc-900">
            {t.store.shippingSummaryTitle}
          </p>
          <p className="mt-1.5">
            {t.store.westShippingFree} · {t.store.eastShippingFee}{" "}
            {(store.eastShippingCents / 100).toFixed(2)}
          </p>
        </div>
      </div>
    </footer>
  );
}
