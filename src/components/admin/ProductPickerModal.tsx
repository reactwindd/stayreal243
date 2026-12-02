"use client";

import { useMemo, useState } from "react";
import { Gem, Search, X } from "lucide-react";
import type { CaratOption } from "@/db/schema";
import { formatMYR } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import { useBackToClose } from "@/lib/use-back-to-close";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { ImageLightbox } from "./ImageLightbox";
import { useLocale } from "./LocaleProvider";

export interface PickerProductOption {
  id: string;
  name: string;
  spec: string;
  sortOrder?: number;
  productType?: string;
  caratSize?: string;
  caratOptions?: CaratOption[] | null;
  supplier: string;
  category: string;
  salesCategory: string;
  priceCents: number;
  coverPhotoKey: string | null;
  coverPhotoKeys?: string[] | null;
  photoKey: string | null;
  ringSizes: string[] | null;
  ringOtherSize: boolean;
  active: boolean;
}

export function ProductPickerModal({
  products,
  selectedId,
  onSelect,
  onClose,
}: {
  products: PickerProductOption[];
  selectedId: string;
  onSelect: (product: PickerProductOption) => void;
  onClose: () => void;
}) {
  const { t } = useLocale();
  useScrollLock(true);
  useBackToClose(true, onClose);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [enlarged, setEnlarged] = useState<{
    src: string;
    images?: string[];
    initialIndex?: number;
    title: string;
    subtitle?: string;
  } | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      const cat = (p.category || p.salesCategory || "").trim();
      if (cat) set.add(cat);
    }
    return Array.from(set).sort();
  }, [products]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<
      string,
      {
        name: string;
        category: string;
        coverPhotoKey: string | null;
        coverPhotoKeys: string[];
        standalone: PickerProductOption | null;
        variants: PickerProductOption[];
      }
    >();

    for (const p of products) {
      if (!p.active) continue;
      const cat = (p.category || p.salesCategory || "").trim();
      if (categoryFilter !== "ALL" && cat !== categoryFilter) continue;
      if (
        q &&
        ![
          p.name,
          p.spec,
          p.caratSize ?? "",
          ...(p.caratOptions?.map((c) => c.label) ?? []),
          p.supplier,
          cat,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q)
      ) {
        continue;
      }

      const gallery =
        p.coverPhotoKeys && p.coverPhotoKeys.length > 0
          ? p.coverPhotoKeys.filter(Boolean)
          : p.coverPhotoKey
            ? [p.coverPhotoKey]
            : [];

      if (!map.has(p.name)) {
        map.set(p.name, {
          name: p.name,
          category: cat,
          coverPhotoKey: gallery[0] ?? null,
          coverPhotoKeys: gallery,
          standalone: null,
          variants: [],
        });
      }
      const group = map.get(p.name)!;
      if (group.coverPhotoKeys.length === 0 && gallery.length > 0) {
        group.coverPhotoKeys = gallery;
        group.coverPhotoKey = gallery[0] ?? null;
      }
      if (p.spec.trim() === "") {
        group.standalone = p;
      } else {
        group.variants.push(p);
      }
    }

    for (const group of map.values()) {
      group.variants.sort((a, b) => {
        const sa = a.sortOrder ?? 0;
        const sb = b.sortOrder ?? 0;
        if (sa !== sb) return sa - sb;
        return a.spec.localeCompare(b.spec, undefined, {
          numeric: true,
          sensitivity: "base",
        });
      });
    }

    return Array.from(map.values());
  }, [products, query, categoryFilter]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="fixed inset-0 touch-none bg-zinc-950/55 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-label={t.manualOrder.pickerTitle}
        className="relative z-10 flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-2xl border border-zinc-200 bg-white shadow-2xl sm:rounded-2xl"
      >
        <header className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <h3 className="text-base font-semibold text-zinc-900">
            {t.manualOrder.pickerTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Search & Category Filter */}
        <div className="grid grid-cols-1 gap-2.5 border-b border-zinc-100 bg-zinc-50 p-4 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.manualOrder.pickerSearch}
              className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-zinc-900"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700"
          >
            <option value="ALL">{t.products.allCategories}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Grouped Product + Variant List */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {grouped.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              {t.products.empty}
            </p>
          ) : (
            grouped.map((group) => {
              if (group.variants.length === 0 && group.standalone) {
                const standalone = group.standalone;
                const isSelected = standalone.id === selectedId;
                const carats = standalone.caratOptions ?? [];
                const prices =
                  carats.length > 0
                    ? carats.map((c) => c.priceCents)
                    : [standalone.priceCents];
                const minP = Math.min(...prices);
                const maxP = Math.max(...prices);
                const priceSummary =
                  minP === maxP
                    ? formatMYR(minP)
                    : `${formatMYR(minP)} – ${formatMYR(maxP)}`;
                return (
                  <button
                    key={group.name}
                    type="button"
                    onClick={() => {
                      onSelect(standalone);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-200 bg-white hover:bg-zinc-50"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                        {group.coverPhotoKey ? (
                          <img
                            src={`/api/admin/products/photo?key=${encodeURIComponent(group.coverPhotoKey)}`}
                            alt={group.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Gem className="h-4 w-4 text-zinc-300" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {group.name}
                        </p>
                        <p
                          className={`truncate text-xs ${
                            isSelected ? "text-zinc-300" : "text-zinc-500"
                          }`}
                        >
                          {group.category || "—"} ·{" "}
                          {carats.length > 0
                            ? carats.map((c) => c.label).join(" / ")
                            : t.products.noVariantsBadge}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-semibold">
                      {priceSummary}
                    </span>
                  </button>
                );
              }

              return (
                <div
                  key={group.name}
                  className="overflow-hidden rounded-xl border border-zinc-200 bg-white"
                >
                  <div className="flex items-center gap-3 border-b border-zinc-100 bg-zinc-50/70 px-3.5 py-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-white">
                      {group.coverPhotoKey ? (
                        <button
                          type="button"
                          onClick={() => {
                            hapticTap();
                            const imgs = group.coverPhotoKeys.map(
                              (k) =>
                                `/api/admin/products/photo?key=${encodeURIComponent(k)}`
                            );
                            setEnlarged({
                              src: imgs[0],
                              images: imgs,
                              initialIndex: 0,
                              title: group.name,
                              subtitle: group.category || undefined,
                            });
                          }}
                          aria-label={`Enlarge ${group.name} photo`}
                          className="h-full w-full cursor-zoom-in transition hover:opacity-90 active:scale-95"
                        >
                          <img
                            src={`/api/admin/products/photo?key=${encodeURIComponent(group.coverPhotoKey)}`}
                            alt={group.name}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ) : (
                        <Gem className="h-4 w-4 text-zinc-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-zinc-900">
                        {group.name}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {group.category || "—"} · {group.variants.length}{" "}
                        {t.products.variantsCount}
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-zinc-100">
                    {group.variants.map((variant) => {
                      const isSelected = variant.id === selectedId;
                      const vPhoto =
                        variant.photoKey ??
                        variant.coverPhotoKey ??
                        variant.coverPhotoKeys?.[0] ??
                        group.coverPhotoKey ??
                        null;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => {
                            onSelect(variant);
                            onClose();
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition ${
                            isSelected
                              ? "bg-zinc-900 text-white"
                              : "hover:bg-zinc-50"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                              {vPhoto ? (
                                <img
                                  src={`/api/admin/products/photo?key=${encodeURIComponent(vPhoto)}`}
                                  alt={variant.spec}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Gem className="h-3.5 w-3.5 text-zinc-300" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">
                                {variant.productType === "RING" &&
                                variant.caratSize &&
                                !(variant.caratOptions?.length) &&
                                variant.caratSize.toLowerCase() !==
                                  variant.spec.toLowerCase()
                                  ? `${variant.caratSize} · ${variant.spec}`
                                  : variant.spec}
                              </p>
                              {variant.caratOptions &&
                                variant.caratOptions.length > 0 && (
                                  <p
                                    className={`truncate text-xs ${
                                      isSelected
                                        ? "text-zinc-300"
                                        : "text-zinc-500"
                                    }`}
                                  >
                                    {variant.caratOptions
                                      .map((c) => c.label)
                                      .join(" / ")}
                                  </p>
                                )}
                            </div>
                          </div>
                          <span className="shrink-0 text-sm font-semibold">
                            {variant.caratOptions &&
                            variant.caratOptions.length > 1
                              ? `${formatMYR(Math.min(...variant.caratOptions.map((c) => c.priceCents)))}+`
                              : formatMYR(
                                  variant.caratOptions?.[0]?.priceCents ??
                                    variant.priceCents
                                )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
      <ImageLightbox
        image={enlarged}
        onClose={() => setEnlarged(null)}
        zIndexClass="z-[70]"
      />
    </div>
  );
}
