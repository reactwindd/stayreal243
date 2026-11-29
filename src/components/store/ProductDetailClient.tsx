"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Gem,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { ImageLightbox } from "@/components/admin/ImageLightbox";
import { useLocale } from "@/components/admin/LocaleProvider";
import { MotionButton } from "@/components/admin/MotionButton";
import { formatMYR } from "@/lib/format";
import { hapticError, hapticSuccess, hapticTap } from "@/lib/haptics";
import type { PublicProduct, PublicStoreInfo } from "@/lib/store-queries";
import { publicPhotoSrc, useStoreCart } from "./StoreCartProvider";

export function ProductDetailClient({
  product,
  initialVariantId,
  store,
}: {
  product: PublicProduct;
  initialVariantId: string;
  store: PublicStoreInfo;
}) {
  const { t } = useLocale();
  const { addItem } = useStoreCart();

  const initialVariant =
    product.variants.find((v) => v.id === initialVariantId) ??
    product.variants[0];

  const [variantId, setVariantId] = useState(initialVariant.id);
  const activeVariant = useMemo(
    () =>
      product.variants.find((v) => v.id === variantId) ?? product.variants[0],
    [product.variants, variantId]
  );

  const [caratLabel, setCaratLabel] = useState(
    initialVariant.caratOptions?.[0]?.label ?? initialVariant.caratSize ?? ""
  );
  const [selectedSize, setSelectedSize] = useState(
    initialVariant.ringSizes?.[0] ?? ""
  );
  const [customSize, setCustomSize] = useState("");
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const allPhotoKeys = useMemo(() => {
    const keys = new Set<string>(product.gallery);
    for (const v of product.variants) {
      if (v.photoKey) keys.add(v.photoKey);
    }
    return Array.from(keys);
  }, [product]);

  const [activePhotoKey, setActivePhotoKey] = useState<string | null>(
    initialVariant.photoKey ?? product.gallery[0] ?? null
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const caratOptions = activeVariant.caratOptions ?? [];
  const selectedCarat =
    caratOptions.length > 0
      ? caratOptions.find((c) => c.label === caratLabel) ?? caratOptions[0]
      : null;

  const activePriceCents =
    selectedCarat?.priceCents ?? activeVariant.priceCents;

  const isRing = product.productType === "RING";
  const ringSizes = isRing ? activeVariant.ringSizes ?? [] : [];
  const allowCustomSize = isRing && activeVariant.ringOtherSize;
  const requiresSizeSelection =
    isRing && (ringSizes.length > 0 || allowCustomSize);

  function handleSelectVariant(nextId: string) {
    hapticTap();
    setVariantId(nextId);
    setSizeError(null);
    const nextVar = product.variants.find((v) => v.id === nextId);
    if (!nextVar) return;
    if (nextVar.caratOptions && nextVar.caratOptions.length > 0) {
      setCaratLabel(nextVar.caratOptions[0].label);
    } else {
      setCaratLabel(nextVar.caratSize ?? "");
    }
    if (nextVar.ringSizes && nextVar.ringSizes.length > 0) {
      setSelectedSize(nextVar.ringSizes[0]);
      setCustomSize("");
    } else {
      setSelectedSize(nextVar.ringOtherSize ? "__OTHER__" : "");
    }
    if (nextVar.photoKey) {
      setActivePhotoKey(nextVar.photoKey);
    } else if (product.gallery[0]) {
      setActivePhotoKey(product.gallery[0]);
    }
  }

  function handleAddToBag() {
    setSizeError(null);

    let resolvedRingSize = "";
    if (requiresSizeSelection) {
      if (selectedSize === "__OTHER__") {
        if (!customSize.trim()) {
          hapticError();
          setSizeError(t.store.customSizeRequiredHint);
          return;
        }
        resolvedRingSize = customSize.trim();
      } else if (!selectedSize) {
        hapticError();
        setSizeError(t.store.sizeRequiredHint);
        return;
      } else {
        resolvedRingSize = selectedSize;
      }
    }

    const resolvedCarat =
      selectedCarat?.label ?? (isRing ? activeVariant.caratSize.trim() : "");

    hapticSuccess();
    addItem({
      productId: activeVariant.id,
      groupPrimaryId: product.id,
      name: product.name,
      spec: activeVariant.spec.trim(),
      caratLabel: resolvedCarat,
      ringSize: resolvedRingSize,
      qty,
      unitPriceCents: activePriceCents,
      photoKey: activeVariant.photoKey ?? product.gallery[0] ?? null,
    });

    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  }

  const mainPhotoSrc = publicPhotoSrc(activePhotoKey ?? allPhotoKeys[0] ?? null);
  const lightboxImages = allPhotoKeys
    .map((k) => publicPhotoSrc(k))
    .filter((x): x is string => Boolean(x));
  const activeLightboxIndex = Math.max(
    0,
    mainPhotoSrc ? lightboxImages.indexOf(mainPhotoSrc) : 0
  );

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 transition hover:text-zinc-900"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.store.backToCatalog}
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: 1:1 Gallery */}
        <div className="space-y-3 lg:col-span-6">
          <button
            type="button"
            disabled={!mainPhotoSrc}
            onClick={() => {
              if (!mainPhotoSrc) return;
              hapticTap();
              setLightboxOpen(true);
            }}
            className="relative block aspect-square w-full overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xs disabled:cursor-default"
          >
            {mainPhotoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mainPhotoSrc}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-zinc-300">
                <Gem className="h-14 w-14" />
              </div>
            )}
          </button>

          {allPhotoKeys.length > 1 && (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 sm:gap-2.5">
              {allPhotoKeys.map((key) => {
                const src = publicPhotoSrc(key);
                if (!src) return null;
                const selected = (activePhotoKey ?? allPhotoKeys[0]) === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setActivePhotoKey(key);
                    }}
                    className={`aspect-square w-full overflow-hidden rounded-xl border-2 bg-white transition ${
                      selected
                        ? "border-zinc-900 ring-2 ring-zinc-900/15"
                        : "border-zinc-200 opacity-75 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Options & Add to Bag */}
        <div className="space-y-6 lg:col-span-6">
          <div>
            {product.category && (
              <span className="inline-flex rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600">
                {product.category}
              </span>
            )}
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
              {product.name}
            </h1>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900">
              {formatMYR(activePriceCents)}
            </p>
            {product.productNotes && (
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-zinc-600">
                {product.productNotes}
              </p>
            )}
          </div>

          <div className="space-y-5 rounded-3xl border border-zinc-200 bg-white p-5 shadow-xs sm:p-6">
            {/* Variant Selector */}
            {!product.isStandalone && (
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {t.store.variantLabel}
                </span>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const active = v.id === activeVariant.id;
                    const vPhoto = publicPhotoSrc(v.photoKey);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => handleSelectVariant(v.id)}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                          active
                            ? "border-zinc-900 bg-zinc-900 text-white"
                            : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100"
                        }`}
                      >
                        {vPhoto && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={vPhoto}
                            alt=""
                            className="h-5 w-5 rounded-md object-cover"
                          />
                        )}
                        <span>{v.spec || "Standard"}</span>
                      </button>
                    );
                  })}
                </div>
                {activeVariant.specNotes && (
                  <p className="mt-2 text-xs text-zinc-500">
                    {activeVariant.specNotes}
                  </p>
                )}
              </div>
            )}

            {/* Carat Options (or Fixed Carat Badge) */}
            {caratOptions.length > 0 ? (
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {t.store.caratLabel}
                </span>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {caratOptions.map((c) => {
                    const selected = selectedCarat?.label === c.label;
                    return (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setCaratLabel(c.label);
                        }}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                          selected
                            ? "border-zinc-900 bg-zinc-900 text-white"
                            : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100"
                        }`}
                      >
                        {c.label} · {formatMYR(c.priceCents)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              isRing &&
              activeVariant.caratSize.trim() && (
                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    {t.store.caratLabel}
                  </span>
                  <p className="mt-1.5 inline-flex rounded-lg bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-800">
                    {activeVariant.caratSize}
                  </p>
                </div>
              )
            )}

            {/* Ring Size Selector */}
            {requiresSizeSelection && (
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {t.store.ringSizeLabel}
                </span>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {ringSizes.map((size) => {
                    const selected = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setSelectedSize(size);
                          setSizeError(null);
                        }}
                        className={`min-w-[2.75rem] rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          selected
                            ? "border-zinc-900 bg-zinc-900 text-white"
                            : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100"
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}

                  {allowCustomSize && (
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setSelectedSize("__OTHER__");
                        setSizeError(null);
                      }}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                        selectedSize === "__OTHER__"
                          ? "border-zinc-900 bg-zinc-900 text-white"
                          : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100"
                      }`}
                    >
                      {t.store.otherSizeOption}
                    </button>
                  )}
                </div>

                {selectedSize === "__OTHER__" && (
                  <input
                    type="text"
                    value={customSize}
                    onChange={(e) => {
                      setCustomSize(e.target.value);
                      setSizeError(null);
                    }}
                    maxLength={40}
                    placeholder={t.store.customSizePlaceholder}
                    className="mt-2.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
                  />
                )}

                {sizeError && (
                  <p className="mt-2 text-xs font-medium text-rose-600">
                    {sizeError}
                  </p>
                )}
              </div>
            )}

            {/* Quantity & Add Button */}
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <div className="inline-flex h-12 items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-2 sm:w-36">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setQty((prev) => Math.max(1, prev - 1));
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-sm font-semibold tabular-nums text-zinc-900">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setQty((prev) => Math.min(99, prev + 1));
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <MotionButton
                type="button"
                onClick={handleAddToBag}
                className="flex h-12 min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800 sm:w-auto sm:flex-1"
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-4 w-4 shrink-0" />
                    <span>{t.store.addedToBag}</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4 shrink-0" />
                    <span>
                      {t.store.addToBagBtn} · {formatMYR(activePriceCents * qty)}
                    </span>
                  </>
                )}
              </MotionButton>
            </div>
          </div>

          {/* Shipping & Policy Details */}
          <div className="grid gap-3 text-xs text-zinc-600 sm:grid-cols-2">
            <div className="rounded-2xl border border-zinc-200 bg-white/80 p-4">
              <div className="flex items-center gap-2 font-semibold text-zinc-900">
                <Truck className="h-4 w-4 text-zinc-500" />
                {t.store.shippingSummaryTitle}
              </div>
              <p className="mt-1.5 leading-relaxed">
                {t.store.westShippingFree}
                <br />
                {t.store.eastShippingFee}{" "}
                {(store.eastShippingCents / 100).toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white/80 p-4">
              <div className="flex items-center gap-2 font-semibold text-zinc-900">
                <ShieldCheck className="h-4 w-4 text-zinc-500" />
                {t.store.policyHeading}
              </div>
              <p className="mt-1.5 leading-relaxed">{store.refundPolicyText}</p>
            </div>
          </div>
        </div>
      </div>

      <ImageLightbox
        image={
          lightboxOpen && mainPhotoSrc
            ? {
                src: mainPhotoSrc,
                images: lightboxImages,
                initialIndex: activeLightboxIndex,
                title: product.name,
                subtitle: product.category || undefined,
              }
            : null
        }
        onClose={() => setLightboxOpen(false)}
      />
    </div>
  );
}
