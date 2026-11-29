import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/store/ProductDetailClient";
import { getPublicProductById } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

export default async function StoreProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getPublicProductById(id);

  if (!data) {
    notFound();
  }

  return (
    <ProductDetailClient
      store={data.store}
      product={data.product}
      initialVariantId={data.selectedVariantId}
    />
  );
}
