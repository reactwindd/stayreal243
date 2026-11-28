"use client";

import { useState, useTransition } from "react";
import { Save, UploadCloud } from "lucide-react";
import {
  importLegacyBackupAction,
  updateStoreSettingsAction,
} from "@/app/admin/actions";

interface SettingsData {
  brandName: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountHolder: string;
  refundPolicyText: string;
}

export function SettingsAndBackup({
  initial,
}: {
  initial: SettingsData | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [brandName, setBrandName] = useState(
    initial?.brandName ?? "stayreal243"
  );
  const [bankName, setBankName] = useState(initial?.bankName ?? "");
  const [bankAccountNo, setBankAccountNo] = useState(
    initial?.bankAccountNo ?? ""
  );
  const [bankAccountHolder, setBankAccountHolder] = useState(
    initial?.bankAccountHolder ?? ""
  );
  const [refundPolicyText, setRefundPolicyText] = useState(
    initial?.refundPolicyText ??
      "All orders are made-to-order / just-in-time from our partner factories and are strictly non-refundable once payment is verified."
  );
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsMsg(null);
    startTransition(async () => {
      await updateStoreSettingsAction({
        brandName,
        bankName,
        bankAccountNo,
        bankAccountHolder,
        refundPolicyText,
      });
      setSettingsMsg("Settings saved.");
    });
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportMsg("Reading & importing backup into Neon...");
    try {
      const text = await file.text();
      const result = await importLegacyBackupAction(text);
      setImportMsg(
        `Imported ${result.importedProducts} products, ${result.importedCustomers} customers, and ${result.importedOrders} orders.`
      );
    } catch (err) {
      setImportMsg(
        err instanceof Error ? err.message : "Failed to import backup JSON."
      );
    }
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSaveSettings}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-base font-semibold text-zinc-900">
          Store, DuitNow & Policy Settings
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Brand Name
            </span>
            <input
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Bank Name (for DuitNow / Transfer)
            </span>
            <input
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="e.g. Maybank / CIMB / DuitNow"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Bank Account Number
            </span>
            <input
              value={bankAccountNo}
              onChange={(e) => setBankAccountNo(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Account Holder Name
            </span>
            <input
              value={bankAccountHolder}
              onChange={(e) => setBankAccountHolder(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Strict Non-Refundable Policy Text
            </span>
            <textarea
              rows={3}
              value={refundPolicyText}
              onChange={(e) => setRefundPolicyText(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600">
          Malaysia Shipping Rules: <strong>West Malaysia = Free (RM 0.00)</strong>{" "}
          · <strong>East Malaysia = +RM 7.00</strong> · No tax handling.
        </div>

        <div className="flex items-center justify-between">
          {settingsMsg ? (
            <p className="text-sm font-medium text-emerald-700">
              {settingsMsg}
            </p>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {isPending ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>

      {/* Legacy Jewelry Order Book JSON Backup Importer */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-zinc-900">
          Import Legacy Order Book Backup (JSON)
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          Exported from your previous ChatGPT IndexedDB app (
          <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs">
            备份与还原 → 下载完整备份
          </code>
          ). Imports products (RMB/KRW/MYR), customers, orders, and uploads
          receipts to your private Cloudflare R2 bucket.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-100">
            <UploadCloud className="h-4 w-4" />
            Select JSON Backup File
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
          </label>
          {importMsg && (
            <p className="text-sm font-medium text-zinc-700">{importMsg}</p>
          )}
        </div>
      </section>
    </div>
  );
}
