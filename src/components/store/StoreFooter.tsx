"use client";

import Link from "next/link";
import { useLocale } from "@/components/admin/LocaleProvider";
import type { PublicStoreInfo } from "@/lib/store-queries";

export function StoreFooter({ store }: { store: PublicStoreInfo }) {
  const { t } = useLocale();

  return (
    <footer className="mt-16 border-t border-zinc-200 bg-white/70">
      <div className="mx-auto max-w-6xl px-4 py-10 text-xs text-zinc-600 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-2">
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

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200/80 pt-5">
          <p className="text-zinc-400">
            © {new Date().getFullYear()} {store.brandName}
          </p>
          <nav className="flex flex-wrap items-center gap-4 font-medium text-zinc-600">
            <Link
              href="/terms"
              className="underline-offset-4 transition hover:text-zinc-900 hover:underline"
            >
              {t.store.termsLink}
            </Link>
            <Link
              href="/privacy"
              className="underline-offset-4 transition hover:text-zinc-900 hover:underline"
            >
              {t.store.privacyLink}
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
