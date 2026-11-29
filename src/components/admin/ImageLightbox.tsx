"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";

export function ImageLightbox({
  image,
  onClose,
  zIndexClass = "z-50",
}: {
  image: { src: string; title: string; subtitle?: string } | null;
  onClose: () => void;
  zIndexClass?: string;
}) {
  return (
    <AnimatePresence>
      {image && (
        <div className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4`}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-zinc-950/75 backdrop-blur-xs"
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

            <div className="aspect-square w-full bg-zinc-950">
              <img
                src={image.src}
                alt={image.title}
                className="h-full w-full object-contain"
              />
            </div>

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
