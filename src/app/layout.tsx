import type { Metadata, Viewport } from "next";
import { PwaInstaller } from "@/components/PwaInstaller";
import { getServerLocale } from "@/lib/i18n-server";
import { getMetadataBaseUrl } from "@/lib/site-url";
import { getPublicStoreInfo } from "@/lib/store-queries";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, metadataBase] = await Promise.all([
    getServerLocale(),
    getMetadataBaseUrl(),
  ]);

  let brandName = "stayreal243";
  try {
    const store = await getPublicStoreInfo();
    if (store.brandName.trim()) {
      brandName = store.brandName.trim();
    }
  } catch {
    // Fallback cleanly if DB is unavailable
  }

  const defaultTitle =
    locale === "zh"
      ? `${brandName} · 莫桑钻与925纯银定制饰品`
      : `${brandName} · Fine Moissanite & 925 Silver Jewelry`;
  const description =
    locale === "zh"
      ? `${brandName} 甄选按单定制莫桑钻与925纯银饰品，合作工坊匠心打造，西马全境免运费。`
      : `Curated made-to-order moissanite and 925 silver jewelry by ${brandName}. Free shipping across West Malaysia.`;

  return {
    metadataBase,
    title: {
      default: defaultTitle,
      template: `%s · ${brandName}`,
    },
    description,
    applicationName: brandName,
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      siteName: brandName,
      locale: locale === "zh" ? "zh_MY" : "en_MY",
      title: defaultTitle,
      description,
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description,
    },
    appleWebApp: {
      capable: true,
      title: brandName,
      statusBarStyle: "black-translucent",
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#18181b",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getServerLocale();

  return (
    <html lang={locale} data-locale={locale}>
      <body className="min-h-screen antialiased">
        <PwaInstaller />
        {children}
      </body>
    </html>
  );
}
