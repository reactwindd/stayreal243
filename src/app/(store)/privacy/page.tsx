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
  const title = locale === "zh" ? "隐私政策" : "Privacy Policy";
  const description =
    locale === "zh"
      ? `${store.brandName} 个人资料与付款凭证隐私保护说明。`
      : `How ${store.brandName} collects, uses, and protects your order and contact details.`;

  return {
    title,
    description,
    alternates: { canonical: "/privacy" },
    openGraph: {
      title: `${title} · ${store.brandName}`,
      description,
      url: "/privacy",
    },
  };
}

export default async function PrivacyPage() {
  const store = await getPublicStoreInfo();
  return <LegalPolicyView kind="privacy" store={store} />;
}
