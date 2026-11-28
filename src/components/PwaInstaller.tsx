"use client";

import { useEffect } from "react";

export function PwaInstaller() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignore registration failure in unsupported/private browsing contexts
    });
  }, []);

  return null;
}
