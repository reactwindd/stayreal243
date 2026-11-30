"use client";

import type React from "react";
import { useEffect, useRef } from "react";

interface OverlayStackEntry {
  id: number;
  href: string;
  onClose: () => void;
}

const OVERLAY_STATE_KEY = "__stayrealOverlayId";
const overlayStack: OverlayStackEntry[] = [];
let nextOverlayId = 1;
let listenerAttached = false;
let lastLinkClickTs = 0;

function onDocumentClickCapture(e: MouseEvent) {
  const target = e.target as HTMLElement | null;
  if (target?.closest("a[href]")) {
    lastLinkClickTs = Date.now();
  }
}

function getStateOverlayId(state: unknown): number | undefined {
  if (!state || typeof state !== "object") return undefined;
  const val = (state as Record<string, unknown>)[OVERLAY_STATE_KEY];
  return typeof val === "number" ? val : undefined;
}

function onWindowPopState(e: PopStateEvent) {
  if (overlayStack.length === 0) return;

  const targetId = getStateOverlayId(e.state);
  const keepIndex =
    typeof targetId === "number"
      ? overlayStack.findIndex((entry) => entry.id === targetId)
      : -1;

  if (keepIndex === overlayStack.length - 1) {
    return;
  }

  const popped = overlayStack.splice(keepIndex + 1);
  for (let i = popped.length - 1; i >= 0; i--) {
    popped[i].onClose();
  }
}

function ensureGlobalListeners() {
  if (listenerAttached || typeof window === "undefined") return;
  window.addEventListener("popstate", onWindowPopState);
  document.addEventListener("click", onDocumentClickCapture, true);
  listenerAttached = true;
}

/**
 * Pushes a synthetic history entry while an overlay is open so mobile edge-swipe
 * Back gestures and Android Back buttons dismiss only the top popup/menu
 * instead of navigating away from the current page.
 */
export function useBackToClose(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    ensureGlobalListeners();

    const id = nextOverlayId++;
    const entry: OverlayStackEntry = {
      id,
      href: window.location.href,
      onClose: () => onCloseRef.current(),
    };

    overlayStack.push(entry);

    try {
      window.history.pushState({ [OVERLAY_STATE_KEY]: id }, "");
    } catch {
      // Ignore restricted history API environments
    }

    return () => {
      const idx = overlayStack.findIndex((item) => item.id === id);
      if (idx === -1) {
        return;
      }

      overlayStack.splice(idx, 1);

      if (Date.now() - lastLinkClickTs < 400) {
        return;
      }

      window.setTimeout(() => {
        if (Date.now() - lastLinkClickTs < 400) return;
        const activeId = getStateOverlayId(window.history.state);
        if (activeId === id && window.location.href === entry.href) {
          window.history.back();
        }
      }, 0);
    };
  }, [open]);
}

/**
 * Recognizes an explicit horizontal swipe inside a slide-over drawer to dismiss it,
 * while ignoring vertical scrolling gestures.
 */
export function useHorizontalSwipeDismiss(
  direction: "left" | "right",
  onDismiss: () => void
) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchStart: (e: React.TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      startRef.current = { x: touch.clientX, y: touch.clientY };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      const touch = e.changedTouches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dy) > Math.abs(dx) * 0.75) return;
      if (direction === "right" && dx > 68) onDismiss();
      if (direction === "left" && dx < -68) onDismiss();
    },
  };
}
