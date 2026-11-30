import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/store/ProductDetailClient";
import { formatMYR } from "@/lib/format";
import { getServerLocale } from "@/lib/i18n-server";
import { getSiteOrigin } from "@/lib/site-url";
import { getPublicProductById, getPublicStoreInfo } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

function buildPriceText(
  minPriceCents: number,
  maxPriceCents: number,
  locale: "en" | "zh"
): string {
  const minFormatted = formatMYR(minPriceCents);
  if (maxPriceCents > minPriceCents) {
    return locale === "zh" ? `${minFormatted} 起` : `From ${minFormatted}`;
  }
  return minFormatted;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const [data, locale, fallbackStore] = await Promise.all([
    getPublicProductById(id),
    getServerLocale(),
    getPublicStoreInfo().catch(() => null),
  ]);

  if (!data) {
    return {
      title: locale === "zh" ? "未找到商品" : "Product Not Found",
      robots: { index: false, follow: false },
    };
  }

  const { product, store } = data;
  const brand = store.brandName || fallbackStore?.brandName || "stayreal243";
  const priceText = buildPriceText(
    product.minPriceCents,
    product.maxPriceCents,
    locale
  );
  const title = `${product.name} (${priceText})`;
  const description =
    product.productNotes.trim() ||
    (locale === "zh"
      ? `${product.name}${product.category ? ` · ${product.category}` : ""} · ${priceText} · ${brand} 按单定制饰品`
      : `${product.name}${product.category ? ` · ${product.category}` : ""} · ${priceText} · Crafted to order by ${brand}`);

  const ogImages =
    product.gallery.length > 0
      ? [
          {
            url: `/api/products/og/${product.id}`,
            width: 800,
            height: 800,
            alt: product.name,
          },
        ]
      : [
          {
            url: "/opengraph-image",
            width: 1200,
            height: 630,
            alt: brand,
          },
        ];

  return {
    title,
    description,
    alternates: {
      canonical: `/product/${product.id}`,
    },
    openGraph: {
      type: "website",
      siteName: brand,
      title: `${title} · ${brand}`,
      description,
      url: `/product/${product.id}`,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · ${brand}`,
      description,
      images: ogImages.map((img) => img.url),
    },
  };
}

export default async function StoreProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [data, origin] = await Promise.all([
    getPublicProductById(id),
    getSiteOrigin(),
  ]);

  if (!data) {
    notFound();
  }

  const { product, store } = data;
  const minRM = (product.minPriceCents / 100).toFixed(2);
  const maxRM = (product.maxPriceCents / 100).toFixed(2);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description:
      product.productNotes.trim() ||
      `${product.name} crafted to order by ${store.brandName}.`,
    category: product.category || undefined,
    image:
      product.gallery.length > 0
        ? [`${origin}/api/products/og/${product.id}`]
        : [`${origin}/opengraph-image`],
    brand: {
      "@type": "Brand",
      name: store.brandName,
    },
    offers:
      product.maxPriceCents > product.minPriceCents
        ? {
            "@type": "AggregateOffer",
            priceCurrency: "MYR",
            lowPrice: minRM,
            highPrice: maxRM,
            offerCount: product.variants.length,
            availability: "https://schema.org/InStock",
            url: `${origin}/product/${product.id}`,
          }
        : {
            "@type": "Offer",
            priceCurrency: "MYR",
            price: minRM,
            availability: "https://schema.org/InStock",
            url: `${origin}/product/${product.id}`,
          },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetailClient
        store={store}
        product={product}
        initialVariantId={data.selectedVariantId}
      />
    </>
  );
}
