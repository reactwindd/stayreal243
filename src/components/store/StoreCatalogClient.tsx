"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Gem, Images, Search, Sparkles, X } from "lucide-react";
import { useLocale } from "@/components/admin/LocaleProvider";
import { formatMYR } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import type {
  PublicCategory,
  PublicProduct,
  PublicStoreInfo,
} from "@/lib/store-queries";
import { FeaturedSpotlightBanner } from "./FeaturedSpotlightBanner";
import { publicPhotoSrc } from "./StoreCartProvider";

type SortMode = "newest" | "price-asc" | "price-desc" | "name-asc";

export function StoreCatalogClient({
  store,
  categories,
  products,
  featuredProducts,
}: {
  store: PublicStoreInfo;
  categories: PublicCategory[];
  products: PublicProduct[];
  featuredProducts: PublicProduct[];
}) {
  const { t } = useLocale();
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortMode>("newest");

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      if (!p.category) continue;
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    }
    return counts;
  }, [products]);

  const filterCategories = useMemo(() => {
    const names = new Set<string>();
    for (const c of categories) {
      if (categoryCounts.get(c.name)) names.add(c.name);
    }
    for (const key of categoryCounts.keys()) {
      names.add(key);
    }
    return Array.from(names);
  }, [categories, categoryCounts]);

  const visibleProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (selectedCategory !== "ALL" && p.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      if (p.name.toLowerCase().includes(q)) return true;
      if (p.category.toLowerCase().includes(q)) return true;
      if (p.productNotes.toLowerCase().includes(q)) return true;
      return p.variants.some(
        (v) =>
          v.spec.toLowerCase().includes(q) ||
          v.caratSize.toLowerCase().includes(q) ||
          (v.caratOptions ?? []).some((c) => c.label.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "price-asc") return a.minPriceCents - b.minPriceCents;
      if (sortBy === "price-desc") return b.maxPriceCents - a.maxPriceCents;
      if (sortBy === "name-asc") return a.name.localeCompare(b.name);
      return b.latestUpdatedMs - a.latestUpdatedMs;
    });
  }, [products, selectedCategory, query, sortBy]);

  return (
    <div className="space-y-8">
      {/* Mobile-first Featured Spotlight Hero */}
      {featuredProducts.length > 0 ? (
        <section className="grid gap-6 rounded-3xl border border-zinc-200/80 bg-white p-4 shadow-xs sm:p-6 lg:grid-cols-12 lg:items-center lg:gap-10 lg:p-8">
          <div className="order-1 lg:order-2 lg:col-span-5">
            <FeaturedSpotlightBanner slides={featuredProducts} />
          </div>

          <div className="order-2 lg:order-1 lg:col-span-7">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>{store.brandName}</span>
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900 sm:mt-4 sm:text-4xl">
              {t.store.heroTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 sm:text-base">
              {t.store.heroSubtitle}
            </p>
          </div>
        </section>
      ) : (
        <section className="relative overflow-hidden rounded-3xl border border-zinc-200/80 bg-white px-6 py-9 shadow-xs sm:px-10 sm:py-12">
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>{store.brandName}</span>
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              {t.store.heroTitle}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 sm:text-base">
              {t.store.heroSubtitle}
            </p>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full bg-amber-100/50 blur-3xl"
          />
        </section>
      )}

      {/* Filter & Search Bar */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.store.searchPlaceholder}
              className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-10 pr-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 hover:text-zinc-700"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            aria-label="Sort products"
            className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-700 focus:border-zinc-900 focus:outline-none"
          >
            <option value="newest">{t.store.sortFeatured}</option>
            <option value="price-asc">{t.store.sortPriceAsc}</option>
            <option value="price-desc">{t.store.sortPriceDesc}</option>
            <option value="name-asc">{t.store.sortNameAsc}</option>
          </select>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setSelectedCategory("ALL");
            }}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              selectedCategory === "ALL"
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
            }`}
          >
            {t.store.allCategories} ({products.length})
          </button>

          {filterCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                hapticTap();
                setSelectedCategory(cat);
              }}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                selectedCategory === cat
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
              }`}
            >
              {cat} ({categoryCounts.get(cat) ?? 0})
            </button>
          ))}
        </div>
      </section>

      {/* Catalog Grid */}
      {visibleProducts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300 bg-white/70 px-6 py-16 text-center">
          <Gem className="mx-auto h-8 w-8 text-zinc-300" />
          <h2 className="mt-3 text-base font-semibold text-zinc-900">
            {t.store.emptyTitle}
          </h2>
          <p className="mt-1 text-sm text-zinc-500">{t.store.emptySubtitle}</p>
          {(selectedCategory !== "ALL" || query) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("ALL");
                setQuery("");
              }}
              className="mt-5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800"
            >
              {t.store.resetFilters}
            </button>
          )}
        </div>
      ) : (
        <section className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {visibleProducts.map((product) => {
            const thumbSrc = publicPhotoSrc(product.gallery[0]);
            const optionCount = product.variants.reduce((acc, v) => {
              if (v.caratOptions && v.caratOptions.length > 0) {
                return acc + v.caratOptions.length;
              }
              return acc + 1;
            }, 0);
            const hasRange = product.maxPriceCents > product.minPriceCents;

            return (
              <motion.div
                key={product.id}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.16 }}
              >
                <Link
                  href={`/product/${product.id}`}
                  onClick={() => hapticTap()}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs transition hover:border-zinc-300 hover:shadow-md"
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-zinc-100">
                    {thumbSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbSrc}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-300">
                        <Gem className="h-10 w-10" />
                      </div>
                    )}

                    {product.category && (
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-zinc-800 shadow-xs backdrop-blur-xs">
                        {product.category}
                      </span>
                    )}

                    {product.gallery.length > 1 && (
                      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-zinc-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                        <Images className="h-3 w-3" />
                        {product.gallery.length}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                    <div>
                      <h2 className="line-clamp-2 text-sm font-semibold text-zinc-900">
                        {product.name}
                      </h2>
                      {(optionCount > 1 || product.productType === "RING") && (
                        <p className="mt-1 text-xs text-zinc-500">
                          {product.productType === "RING"
                            ? t.store.ringBadge
                            : ""}
                          {product.productType === "RING" && optionCount > 1
                            ? " · "
                            : ""}
                          {optionCount > 1
                            ? `${optionCount} ${t.store.optionsCount}`
                            : ""}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-baseline gap-1.5">
                      {hasRange && (
                        <span className="text-[11px] font-medium text-zinc-500">
                          {t.store.fromPrice}
                        </span>
                      )}
                      <span className="text-sm font-semibold tabular-nums text-zinc-900 sm:text-base">
                        {formatMYR(product.minPriceCents)}
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </section>
      )}
    </div>
  );
}
