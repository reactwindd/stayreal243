import { getAdminSecurityData, getAdminSettings } from "@/lib/admin-queries";
import { MESSAGES } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { SettingsAndBackup } from "@/components/admin/SettingsAndBackup";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [settings, security, locale] = await Promise.all([
    getAdminSettings(),
    getAdminSecurityData(),
    getServerLocale(),
  ]);
  const t = MESSAGES[locale].settings;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="admin-page-title min-w-0 truncate text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          {t.title}
        </h1>
      </div>
      <SettingsAndBackup initial={settings} security={security} />
    </div>
  );
}
