import { getAdminCustomersWorkspaceData } from "@/lib/admin-queries";
import { CustomersManager } from "@/components/admin/CustomersManager";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const { customers, unlinkedOrderCount } =
    await getAdminCustomersWorkspaceData();

  return (
    <CustomersManager
      customers={customers}
      unlinkedOrderCount={unlinkedOrderCount}
    />
  );
}
