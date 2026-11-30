import type { Metadata, Viewport } from "next";
import { PwaInstaller } from "@/components/PwaInstaller";
import { getServerLocale } from "@/lib/i18n-server";
import "./globals.css";

export const metadata: Metadata = {
  title: "stayreal243 · 莫桑钻与925纯银定制饰品",
  description: "stayreal243 精选按单定制莫桑钻与925纯银饰品。",
  applicationName: "stayreal243",
  appleWebApp: {
    capable: true,
    title: "stayreal243",
    statusBarStyle: "black-translucent",
  },
};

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
