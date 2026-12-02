"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Factory,
  FolderTree,
  Gem,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  Settings,
  Users,
  X,
} from "lucide-react";
import { adminSignOutAction } from "@/app/admin/actions";
import { hapticTap } from "@/lib/haptics";
import {
  useBackToClose,
  useHorizontalSwipeDismiss,
} from "@/lib/use-back-to-close";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { LanguageToggle, useLocale } from "./LocaleProvider";

export function AdminSidebar({ userEmail }: { userEmail?: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { t } = useLocale();
  useScrollLock(open);
  useBackToClose(open, () => setOpen(false));
  const swipeHandlers = useHorizontalSwipeDismiss("left", () => setOpen(false));

  const navItems = [
    { href: "/admin", label: t.nav.overview, icon: LayoutDashboard },
    { href: "/admin/orders", label: t.nav.orders, icon: PackageCheck },
    { href: "/admin/procurement", label: t.nav.procurement, icon: Factory },
    { href: "/admin/products", label: t.nav.products, icon: Gem },
    { href: "/admin/categories", label: t.nav.categories, icon: FolderTree },
    { href: "/admin/customers", label: t.nav.customers, icon: Users },
    { href: "/admin/settings", label: t.nav.settings, icon: Settings },
  ];

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-4 flex items-center justify-end px-2 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  hapticTap();
                  setOpen(false);
                }}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs text-zinc-500">Language / 语言</span>
          <LanguageToggle />
        </div>
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
          <p className="font-medium text-zinc-900">{t.signedInAdmin}</p>
          <p className="mt-0.5 truncate">{userEmail || "Passkey Session"}</p>
          <form action={adminSignOutAction} className="mt-2.5">
            <button
              type="submit"
              onClick={() => hapticTap()}
              className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {t.signOut}
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar (Hamburger icon only on left, LanguageToggle on right) */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-2.5 lg:hidden print:hidden">
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => {
            hapticTap();
            setOpen(true);
          }}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
          aria-label={t.menu}
        >
          <Menu className="h-5 w-5" />
        </motion.button>
        <LanguageToggle />
      </div>

      {/* Mobile slide-over (left-aligned with smooth AnimatePresence) */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 touch-none bg-zinc-950/40 backdrop-blur-[1px]"
              onClick={() => setOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
              className="relative z-50 w-72 overscroll-contain bg-white shadow-xl"
              {...swipeHandlers}
            >
              {navContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop persistent left sidebar (Jakob's Law) */}
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 bg-white lg:block print:hidden">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>
    </>
  );
}
