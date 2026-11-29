"use client";

import { useEffect } from "react";

let activeLockCount = 0;
let savedBodyOverflow = "";
let savedDocOverscroll = "";

/**
 * Prevents background page scrolling while any modal, drawer, or sheet is open.
 * Uses a ref-count so nested overlays (e.g. sheet + lightbox) stay locked.
 */
export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;

    if (activeLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      savedDocOverscroll = document.documentElement.style.overscrollBehaviorY;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overscrollBehaviorY = "contain";
    }
    activeLockCount += 1;

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
        document.documentElement.style.overscrollBehaviorY = savedDocOverscroll;
      }
    };
  }, [locked]);
}
