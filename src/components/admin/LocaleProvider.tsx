"use client";

import { createContext, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, MESSAGES, type Locale } from "@/lib/i18n";
import { hapticTap } from "@/lib/haptics";
import { AdminMotionProvider } from "./MotionPrimitives";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (typeof MESSAGES)["en"] | (typeof MESSAGES)["zh"];
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "zh",
  setLocale: () => {},
  t: MESSAGES.zh,
});

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  function setLocale(next: Locale) {
    hapticTap();
    setLocaleState(next);
    document.documentElement.lang = next;
    document.documentElement.dataset.locale = next;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <AdminMotionProvider>
      <LocaleContext.Provider
        value={{
          locale,
          setLocale,
          t: MESSAGES[locale],
        }}
      >
        {children}
      </LocaleContext.Provider>
    </AdminMotionProvider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}

export function LanguageToggle() {
  const { locale, setLocale } = useLocale();
  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex shrink-0 rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 text-xs font-medium"
    >
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`whitespace-nowrap rounded-md px-2 py-1 transition sm:px-2.5 ${
          locale === "en"
            ? "bg-white text-zinc-900 shadow-xs"
            : "text-zinc-500 hover:text-zinc-800"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale("zh")}
        className={`whitespace-nowrap rounded-md px-2 py-1 transition sm:px-2.5 ${
          locale === "zh"
            ? "bg-white text-zinc-900 shadow-xs"
            : "text-zinc-500 hover:text-zinc-800"
        }`}
      >
        中文
      </button>
    </div>
  );
}
