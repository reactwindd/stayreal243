"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { useLocale } from "@/components/admin/LocaleProvider";
import { formatMYR } from "@/lib/format";
import { hapticTap } from "@/lib/haptics";
import type { PublicProduct } from "@/lib/store-queries";
import { publicPhotoSrc } from "./StoreCartProvider";

const SLIDE_DURATION_SECONDS = 5;

export function FeaturedSpotlightBanner({
  slides,
}: {
  slides: PublicProduct[];
}) {
  const { t } = useLocale();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const activeSlide = slides[safeIndex];

  const goTo = useCallback(
    (nextIndex: number) => {
      if (slides.length === 0) return;
      const wrapped =
        ((nextIndex % slides.length) + slides.length) % slides.length;
      setActiveIndex(wrapped);
    },
    [slides.length]
  );

  if (!activeSlide) return null;

  const photoSrc = publicPhotoSrc(activeSlide.gallery[0]);
  const hasRange = activeSlide.maxPriceCents > activeSlide.minPriceCents;

  return (
    <div className="space-y-2.5">
      <div
        className="group relative aspect-square w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-900 shadow-sm sm:rounded-3xl"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const startX = touchStartX.current;
          touchStartX.current = null;
          if (startX === null) return;
          const endX = e.changedTouches[0]?.clientX ?? startX;
          const deltaX = endX - startX;
          if (Math.abs(deltaX) > 40) {
            hapticTap();
            goTo(deltaX < 0 ? safeIndex + 1 : safeIndex - 1);
          }
        }}
      >
        <Link
          href={`/product/${activeSlide.id}`}
          onClick={() => hapticTap()}
          className="relative block h-full w-full"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeSlide.id}
              initial={{ opacity: 0.25, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.25 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="absolute inset-0"
            >
              {photoSrc && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoSrc}
                  alt={activeSlide.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              )}
            </motion.div>
          </AnimatePresence>

          {/* Bottom black-up gradient for crisp readable white typography */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/85 via-black/45 to-transparent"
          />

          {/* Top Featured / Category Badges */}
          <div className="pointer-events-none absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
              <Sparkles className="h-3 w-3 text-amber-300" />
              {t.store.featuredBadge}
            </span>
            {activeSlide.category && (
              <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-zinc-900 backdrop-blur-xs">
                {activeSlide.category}
              </span>
            )}
          </div>

          {/* Bottom Labels */}
          <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 sm:inset-x-5 sm:bottom-5">
            <div className="min-w-0 flex-1 text-white">
              <h2 className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight sm:text-xl">
                {activeSlide.name}
              </h2>
              <div className="mt-1 flex flex-wrap items-baseline gap-1.5 text-sm text-zinc-200">
                {hasRange && (
                  <span className="text-xs text-zinc-300">
                    {t.store.fromPrice}
                  </span>
                )}
                <span className="font-semibold tabular-nums text-white">
                  {formatMYR(activeSlide.minPriceCents)}
                </span>
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-zinc-900 shadow-xs transition group-hover:bg-white">
              <span>{t.store.viewPieceCta.replace(" →", "")}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>

        {/* Optional Desktop / Tablet Prev-Next Buttons */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                hapticTap();
                goTo(safeIndex - 1);
              }}
              aria-label="Previous featured item"
              className="absolute left-2.5 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-xs transition hover:bg-black/70 group-hover:opacity-100 sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                hapticTap();
                goTo(safeIndex + 1);
              }}
              aria-label="Next featured item"
              className="absolute right-2.5 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-xs transition hover:bg-black/70 group-hover:opacity-100 sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Time Counter Slider Bars Below Banner Image */}
      {slides.length > 1 && (
        <div
          className="grid gap-1.5 px-0.5"
          style={{
            gridTemplateColumns: `repeat(${slides.length}, minmax(0, 1fr))`,
          }}
        >
          {slides.map((slide, idx) => {
            const isPast = idx < safeIndex;
            const isCurrent = idx === safeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  goTo(idx);
                }}
                aria-label={`Show ${slide.name}`}
                className="group py-1.5 focus:outline-none"
              >
                <span className="relative block h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 transition group-hover:bg-zinc-300">
                  {isPast && (
                    <span className="absolute inset-0 rounded-full bg-zinc-900" />
                  )}
                  {isCurrent && (
                    <span
                      key={safeIndex}
                      onAnimationEnd={() => goTo(safeIndex + 1)}
                      style={{
                        animationName: "spotlight-progress",
                        animationDuration: `${SLIDE_DURATION_SECONDS}s`,
                        animationTimingFunction: "linear",
                        animationFillMode: "forwards",
                        animationPlayState: paused ? "paused" : "running",
                      }}
                      className="absolute inset-y-0 left-0 rounded-full bg-zinc-900"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
