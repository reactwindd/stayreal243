import type { Metadata } from "next";
import { CartPageClient } from "@/components/store/CartPageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "购物车 · Shopping Cart",
  robots: {
    index: false,
    follow: true,
  },
};

export default function StoreCartPage() {
  return <CartPageClient />;
}
