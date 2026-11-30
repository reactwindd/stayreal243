import type { Metadata } from "next";
import { auth } from "@/auth";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { LocaleProvider } from "@/components/admin/LocaleProvider";
import { getServerLocale } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, locale] = await Promise.all([auth(), getServerLocale()]);

  // /admin/login renders without the admin sidebar shell
  if (!session?.user || session.user.role !== "ADMIN") {
    return (
      <LocaleProvider initialLocale={locale}>
        <div data-locale={locale}>{children}</div>
      </LocaleProvider>
    );
  }

  return (
    <LocaleProvider initialLocale={locale}>
      <div data-locale={locale} className="min-h-screen lg:flex">
        <AdminSidebar userEmail={session.user.email} />
        <main className="flex-1 px-4 py-6 sm:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </LocaleProvider>
  );
}
