import { LegalPolicyView } from "@/components/store/LegalPolicyView";
import { getPublicStoreInfo } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const store = await getPublicStoreInfo();
  return <LegalPolicyView kind="terms" store={store} />;
}
