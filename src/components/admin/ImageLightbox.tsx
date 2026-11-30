"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useBackToClose } from "@/lib/use-back-to-close";
import { useScrollLock } from "@/lib/use-scroll-lock";

export function ImageLightbox({
  image,
  onClose,
  zIndexClass = "z-50",
}: {
  image: {
    src: string;
    images?: string[];
    initialIndex?: number;
    title: string;
    subtitle?: string;
  } | null;
  onClose: () => void;
  zIndexClass?: string;
}) {
  const [index, setIndex] = useState(0);
  useScrollLock(Boolean(image));
  useBackToClose(Boolean(image), onClose);

  useEffect(() => {
    if (!image) return;
    setIndex(image.initialIndex ?? 0);
  }, [image]);

  const gallery =
    image?.images && image.images.length > 0
      ? image.images
      : image
        ? [image.src]
        : [];
  const activeSrc = gallery[index] ?? image?.src ?? "";
  const hasMultiple = gallery.length > 1;

  return (
    <AnimatePresence>
      {image && (
        <div
          className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 touch-none bg-zinc-950/75 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            role="dialog"
            aria-label={image.title}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close enlarged image"
              className="absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full bg-zinc-950/70 text-white backdrop-blur-xs transition hover:bg-zinc-950"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative aspect-square w-full bg-zinc-950">
              <img
                src={activeSrc}
                alt={image.title}
                className="h-full w-full object-contain"
              />

              {hasMultiple && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setIndex((i) => (i - 1 + gallery.length) % gallery.length)
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-zinc-950/70 p-2 text-white backdrop-blur-xs transition hover:bg-zinc-950"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setIndex((i) => (i + 1) % gallery.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-zinc-950/70 p-2 text-white backdrop-blur-xs transition hover:bg-zinc-950"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-full bg-zinc-950/75 px-2.5 py-0.5 text-xs font-medium text-white">
                    {index + 1} / {gallery.length}
                  </span>
                </>
              )}
            </div>

            {hasMultiple && (
              <div className="flex gap-1.5 overflow-x-auto border-t border-zinc-800 bg-zinc-950/60 px-3 py-2">
                {gallery.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setIndex(i)}
                    className={`h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                      i === index
                        ? "border-white opacity-100"
                        : "border-transparent opacity-55 hover:opacity-85"
                    }`}
                  >
                    <img
                      src={src}
                      alt={`${image.title} ${i + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="border-t border-zinc-800 px-4 py-3 text-white">
              <p className="truncate text-sm font-semibold">{image.title}</p>
              {image.subtitle && (
                <p className="truncate text-xs text-zinc-400">
                  {image.subtitle}
                </p>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
