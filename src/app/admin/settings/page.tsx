import { getAdminSettings } from "@/lib/admin-queries";
import { SettingsAndBackup } from "@/components/admin/SettingsAndBackup";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const settings = await getAdminSettings();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Settings & Backup Import
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Configure DuitNow transfer details, non-refundable policy, and migrate
          your existing IndexedDB JSON backup.
        </p>
      </div>
      <SettingsAndBackup initial={settings} />
    </div>
  );
}
