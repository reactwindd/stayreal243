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
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/harmonyos-sans-sc-webfont-splitted@1.1.0/dist/index.css"
        />
      </head>
      <body className="min-h-screen antialiased">
        <PwaInstaller />
        {children}
      </body>
    </html>
  );
}
