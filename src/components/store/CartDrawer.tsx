"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Gem,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useLocale } from "@/components/admin/LocaleProvider";
import { formatMYR } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import {
  useBackToClose,
  useHorizontalSwipeDismiss,
} from "@/lib/use-back-to-close";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { publicPhotoSrc, useStoreCart } from "./StoreCartProvider";

export function CartItemsView({
  compact = false,
  onNavigate,
}: {
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useLocale();
  const {
    items,
    shippingRegion,
    setShippingRegion,
    subtotalCents,
    shippingCents,
    totalCents,
    eastShippingCents,
    updateQty,
    removeItem,
    clearCart,
  } = useStoreCart();

  const hasUnavailable = items.some((i) => i.unavailable);

  if (items.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
          <ShoppingCart className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-zinc-900">
          {t.store.cartEmptyTitle}
        </h3>
        <p className="mt-1 max-w-xs text-sm text-zinc-500">
          {t.store.cartEmptySubtitle}
        </p>
        <Link
          href="/"
          onClick={onNavigate}
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800"
        >
          {t.store.browseCatalogBtn}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div className={compact ? "space-y-3" : "space-y-4"}>
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t.store.clearBagConfirm)) {
                hapticTap();
                clearCart();
              }
            }}
            className="text-xs font-medium text-zinc-500 underline-offset-4 hover:text-zinc-900 hover:underline"
          >
            {t.store.clearBagBtn}
          </button>
        </div>

        <ul className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
          {items.map((item) => {
            const imgSrc = publicPhotoSrc(item.photoKey);
            const optionTags = [
              item.spec,
              item.caratLabel,
              item.ringSize ? `#${item.ringSize}` : "",
            ].filter(Boolean);

            return (
              <li
                key={item.lineKey}
                className={`flex gap-3.5 p-3.5 sm:p-4 ${
                  item.unavailable ? "bg-rose-50/50 opacity-75" : ""
                }`}
              >
                <Link
                  href={`/product/${item.groupPrimaryId}`}
                  onClick={onNavigate}
                  className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50"
                >
                  {imgSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imgSrc}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-zinc-300">
                      <Gem className="h-6 w-6" />
                    </div>
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/product/${item.groupPrimaryId}`}
                        onClick={onNavigate}
                        className="block truncate text-sm font-semibold text-zinc-900 hover:underline"
                      >
                        {item.name}
                      </Link>
                      {optionTags.length > 0 && (
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {optionTags.join(" · ")}
                        </p>
                      )}
                      {item.unavailable && (
                        <p className="mt-1 text-xs font-medium text-rose-600">
                          {t.store.unavailableNotice}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        removeItem(item.lineKey);
                      }}
                      className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-rose-600"
                      aria-label={t.store.removeItem}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-50">
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          updateQty(item.lineKey, item.qty - 1);
                        }}
                        className="flex h-8 w-8 items-center justify-center text-zinc-600 transition hover:text-zinc-900"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[1.75rem] text-center text-xs font-semibold tabular-nums text-zinc-900">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          updateQty(item.lineKey, item.qty + 1);
                        }}
                        className="flex h-8 w-8 items-center justify-center text-zinc-600 transition hover:text-zinc-900"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="text-sm font-semibold tabular-nums text-zinc-900">
                      {formatMYR(item.unitPriceCents * item.qty)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Summary & Shipping Region */}
      <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4">
        <div>
          <span className="block text-xs font-medium text-zinc-600">
            {t.store.shippingRegionLabel}
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShippingRegion("WEST_MY");
              }}
              className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                shippingRegion === "WEST_MY"
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {t.store.westRegionOption}
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShippingRegion("EAST_MY");
              }}
              className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                shippingRegion === "EAST_MY"
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {t.store.eastRegionOption} (+{formatMYR(eastShippingCents)})
            </button>
          </div>
        </div>

        <div className="space-y-1.5 border-t border-zinc-100 pt-3 text-sm">
          <div className="flex justify-between text-zinc-600">
            <span>{t.store.subtotalLabel}</span>
            <span className="tabular-nums">{formatMYR(subtotalCents)}</span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>{t.store.shippingLabel}</span>
            <span className="tabular-nums">
              {shippingCents === 0
                ? t.store.freeLabel
                : formatMYR(shippingCents)}
            </span>
          </div>
          <div className="flex justify-between border-t border-zinc-100 pt-2 text-base font-semibold text-zinc-900">
            <span>{t.store.totalLabel}</span>
            <span className="tabular-nums">{formatMYR(totalCents)}</span>
          </div>
        </div>

        <p className="rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-500">
          {t.store.checkoutReadyNote}
        </p>

        <button
          type="button"
          disabled
          title={t.store.checkoutReadyNote}
          className="w-full cursor-not-allowed rounded-xl bg-zinc-900/60 px-4 py-3 text-sm font-medium text-white"
        >
          {hasUnavailable
            ? t.store.unavailableNotice
            : t.store.proceedCheckoutBtn}
        </button>
      </div>
    </div>
  );
}

export function CartDrawer() {
  const { t } = useLocale();
  const { drawerOpen, setDrawerOpen, itemCount, syncCart } = useStoreCart();
  useScrollLock(drawerOpen);
  useBackToClose(drawerOpen, () => setDrawerOpen(false));
  const swipeHandlers = useHorizontalSwipeDismiss("right", () =>
    setDrawerOpen(false)
  );

  useEffect(() => {
    if (drawerOpen) {
      void syncCart();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, setDrawerOpen]);

  return (
    <AnimatePresence>
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 touch-none bg-zinc-950/40 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col overscroll-contain bg-[#f8f7f4] shadow-2xl"
            {...swipeHandlers}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-zinc-900" />
                <h2 className="text-base font-semibold text-zinc-900">
                  {t.store.cartTitle}
                </h2>
                {itemCount > 0 && (
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                    {itemCount}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/cart"
                  onClick={() => setDrawerOpen(false)}
                  className="text-xs font-medium text-zinc-500 hover:text-zinc-900"
                >
                  {t.store.viewFullCart}
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                  aria-label="Close cart"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex flex-1 flex-col overflow-y-auto overscroll-contain p-5">
              <CartItemsView
                compact
                onNavigate={() => setDrawerOpen(false)}
              />
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
