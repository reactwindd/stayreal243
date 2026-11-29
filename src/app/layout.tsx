import type { Metadata, Viewport } from "next";
import { PwaInstaller } from "@/components/PwaInstaller";
import "./globals.css";

export const metadata: Metadata = {
  title: "stayreal243 · Fine Moissanite & Silver Jewelry",
  description: "Made-to-order moissanite and 925 silver jewelry boutique.",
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <PwaInstaller />
        {children}
      </body>
    </html>
  );
}
