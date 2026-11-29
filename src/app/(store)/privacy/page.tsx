import { LegalPolicyView } from "@/components/store/LegalPolicyView";
import { getPublicStoreInfo } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const store = await getPublicStoreInfo();
  return <LegalPolicyView kind="privacy" store={store} />;
}
