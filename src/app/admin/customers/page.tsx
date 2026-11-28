import { getAdminCustomers } from "@/lib/admin-queries";
import { CustomersManager } from "@/components/admin/CustomersManager";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const customers = await getAdminCustomers();
  return <CustomersManager customers={customers} />;
}
