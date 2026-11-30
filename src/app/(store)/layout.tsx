import { LocaleProvider } from "@/components/admin/LocaleProvider";
import { CartDrawer } from "@/components/store/CartDrawer";
import { StoreCartProvider } from "@/components/store/StoreCartProvider";
import { StoreFooter } from "@/components/store/StoreFooter";
import { StoreHeader } from "@/components/store/StoreHeader";
import { getServerLocale } from "@/lib/i18n-server";
import { getPublicStoreInfo } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [store, locale] = await Promise.all([
    getPublicStoreInfo(),
    getServerLocale(),
  ]);

  return (
    <LocaleProvider initialLocale={locale}>
      <StoreCartProvider
        westShippingCents={store.westShippingCents}
        eastShippingCents={store.eastShippingCents}
      >
        <div
          data-locale={locale}
          className="flex min-h-screen flex-col overflow-x-clip bg-[#f8f7f4] text-zinc-900"
        >
          <StoreHeader brandName={store.brandName} />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
            {children}
          </main>
          <StoreFooter store={store} />
          <CartDrawer />
        </div>
      </StoreCartProvider>
    </LocaleProvider>
  );
}
