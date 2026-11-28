import type { Metadata, Viewport } from "next";
import { PwaInstaller } from "@/components/PwaInstaller";
import "./globals.css";

export const metadata: Metadata = {
  title: "stayreal243 · Admin & Order Book",
  description: "Personal jewelry order book, factory procurement, and admin dashboard.",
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
