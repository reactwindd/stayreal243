"use client";

import { AnimatePresence, motion } from "motion/react";
import { useBackToClose } from "@/lib/use-back-to-close";
import { useScrollLock } from "@/lib/use-scroll-lock";

export function FloatingSheet({
  open,
  onClose,
  maxWidthClass = "max-w-lg",
  zIndexClass = "z-40",
  children,
}: {
  open: boolean;
  onClose: () => void;
  maxWidthClass?: string;
  zIndexClass?: string;
  children: React.ReactNode;
}) {
  useScrollLock(open);
  useBackToClose(open, onClose);

  return (
    <AnimatePresence>
      {open && (
        <div
          className={`fixed inset-0 ${zIndexClass} flex items-end justify-center sm:items-center sm:p-4`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 touch-none bg-zinc-950/50 backdrop-blur-[1px]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className={`relative z-10 w-full ${maxWidthClass}`}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
