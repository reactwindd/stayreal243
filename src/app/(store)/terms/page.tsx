import type { Metadata } from "next";
import { LegalPolicyView } from "@/components/store/LegalPolicyView";
import { getServerLocale } from "@/lib/i18n-server";
import { getPublicStoreInfo } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, store] = await Promise.all([
    getServerLocale(),
    getPublicStoreInfo(),
  ]);
  const title = locale === "zh" ? "服务条款" : "Terms & Conditions";
  const description =
    locale === "zh"
      ? `${store.brandName} 定制饰品订购、马来西亚配送与不退款服务条款。`
      : `Made-to-order jewelry terms, Malaysia shipping rates, and non-refundable policy for ${store.brandName}.`;

  return {
    title,
    description,
    alternates: { canonical: "/terms" },
    openGraph: {
      title: `${title} · ${store.brandName}`,
      description,
      url: "/terms",
    },
  };
}

export default async function TermsPage() {
  const store = await getPublicStoreInfo();
  return <LegalPolicyView kind="terms" store={store} />;
}
