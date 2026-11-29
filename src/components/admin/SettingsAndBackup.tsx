"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  LogOut,
  Save,
  ShieldAlert,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  importLegacyRecordsBatchAction,
  revokeAllSessionsAction,
  revokePasskeyAction,
  updateStoreSettingsAction,
} from "@/app/admin/actions";
import { hapticError, hapticSuccess } from "@/lib/haptics";
import { useLocale } from "./LocaleProvider";
import { MotionButton } from "./MotionButton";

interface SettingsData {
  brandName: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountHolder: string;
  refundPolicyText: string;
}

interface PasskeySummary {
  credentialID: string;
  credentialDeviceType: string;
  credentialBackedUp: boolean;
  transports: string | null;
}

interface SecurityData {
  email: string;
  passkeys: PasskeySummary[];
}

interface LegacyFileRef {
  id: string;
  name: string;
  type: string;
  size: number;
}

function dataUrlToFile(dataUrl: string, name: string, mime: string): File {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], name, { type: mime });
}

function stripProductPhotos(p: Record<string, unknown>): Record<string, unknown> {
  const { photo: _p, variantPhoto: _vp, ...rest } = p;
  return rest;
}

function stripOrderAttachment(o: Record<string, unknown>): Record<string, unknown> {
  const attachment = o.attachment as LegacyFileRef | null | undefined;
  return {
    ...o,
    attachment: attachment
      ? {
          id: attachment.id,
          name: attachment.name,
          type: attachment.type,
          size: attachment.size,
        }
      : null,
  };
}

export function SettingsAndBackup({
  initial,
  security,
}: {
  initial: SettingsData | null;
  security: SecurityData;
}) {
  const router = useRouter();
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [securityPending, setSecurityPending] = useState<string | null>(null);
  const [securityMsg, setSecurityMsg] = useState<string | null>(null);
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
  const [savedRecent, setSavedRecent] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsMsg(null);
    setSavedRecent(false);
    startTransition(async () => {
      try {
        await updateStoreSettingsAction({
          brandName,
          bankName,
          bankAccountNo,
          bankAccountHolder,
          refundPolicyText,
        });
        hapticSuccess();
        setSettingsMsg(t.settings.saved);
        setSavedRecent(true);
        setTimeout(() => setSavedRecent(false), 2000);
      } catch {
        hapticError();
      }
    });
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImporting(true);
    setImportMsg("Parsing backup JSON in browser...");

    try {
      const text = await file.text();
      const backup = JSON.parse(text) as {
        format?: string;
        state?: {
          schema?: number;
          products?: Array<Record<string, unknown>>;
          customers?: Array<Record<string, unknown>>;
          orders?: Array<Record<string, unknown>>;
          productPhotos?: Array<{
            name: string;
            photo?: LegacyFileRef | null;
          }>;
        };
        files?: Array<{ id: string; data: string }>;
      };

      if (
        backup.format !== "jewelry-order-book" ||
        backup.state?.schema !== 1 ||
        !Array.isArray(backup.state.products) ||
        !Array.isArray(backup.state.orders)
      ) {
        throw new Error(
          "Invalid backup file. Expected format: 'jewelry-order-book' (schema 1)."
        );
      }

      const rawProducts = backup.state.products;
      const rawCustomers = backup.state.customers ?? [];
      const rawOrders = backup.state.orders;
      const cleanProducts = rawProducts.map(stripProductPhotos);
      const cleanOrders = rawOrders.map(stripOrderAttachment);

      let totalProducts = 0;
      let totalCustomers = 0;
      let totalOrders = 0;

      // 1. Import products & customers in small chunks (no base64 blobs)
      for (let i = 0; i < cleanProducts.length; i += 25) {
        setImportMsg(
          `Importing products ${i + 1}–${Math.min(i + 25, cleanProducts.length)} of ${cleanProducts.length}...`
        );
        const res = await importLegacyRecordsBatchAction({
          products: cleanProducts.slice(i, i + 25),
          customers: i === 0 ? rawCustomers.slice(0, 50) : [],
          orders: [],
        });
        totalProducts += res.importedProducts;
        totalCustomers += res.importedCustomers;
      }

      for (let i = 50; i < rawCustomers.length; i += 50) {
        const res = await importLegacyRecordsBatchAction({
          products: [],
          customers: rawCustomers.slice(i, i + 50),
          orders: [],
        });
        totalCustomers += res.importedCustomers;
      }

      // 2. Import orders in batches of 15
      for (let i = 0; i < cleanOrders.length; i += 15) {
        setImportMsg(
          `Importing orders ${i + 1}–${Math.min(i + 15, cleanOrders.length)} of ${cleanOrders.length}...`
        );
        const res = await importLegacyRecordsBatchAction({
          products: [],
          customers: [],
          orders: cleanOrders.slice(i, i + 15),
        });
        totalOrders += res.importedOrders;
      }

      // 3. Upload product photos & receipts individually to R2 (bypasses 4.5MB limit)
      const fileMap = new Map(
        (backup.files ?? []).map((f) => [f.id, f.data] as const)
      );
      const coverByName = new Map(
        (backup.state.productPhotos ?? [])
          .filter((entry) => entry.photo?.id)
          .map((entry) => [entry.name, entry.photo!] as const)
      );

      let uploadedPhotos = 0;
      let skippedPhotos = 0;

      for (const p of rawProducts) {
        const variantPhoto = p.variantPhoto as
          | { photo?: LegacyFileRef | null }
          | null
          | undefined;
        const directPhoto = p.photo as LegacyFileRef | null | undefined;
        const variantChosen = variantPhoto?.photo ?? directPhoto;
        const coverChosen = coverByName.get(String(p.name));

        const uploads: Array<{ ref: LegacyFileRef; field: "cover" | "variant" }> =
          [];
        if (coverChosen?.id) {
          uploads.push({ ref: coverChosen, field: "cover" });
        }
        if (variantChosen?.id) {
          uploads.push({ ref: variantChosen, field: "variant" });
        }

        for (const item of uploads) {
          const dataUrl = fileMap.get(item.ref.id);
          if (typeof dataUrl !== "string" || !dataUrl.includes(",")) continue;

          setImportMsg(
            `Uploading product photos (${uploadedPhotos + 1})...`
          );
          try {
            const photoFile = dataUrlToFile(
              dataUrl,
              item.ref.name,
              item.ref.type
            );
            const fd = new FormData();
            fd.append("file", photoFile);
            fd.append("productId", String(p.id));
            fd.append("field", item.field);
            const res = await fetch("/api/admin/products/photo", {
              method: "POST",
              body: fd,
            });
            if (res.ok) uploadedPhotos += 1;
            else skippedPhotos += 1;
          } catch {
            skippedPhotos += 1;
          }
        }
      }

      let uploadedReceipts = 0;
      let skippedReceipts = 0;

      for (const o of rawOrders) {
        const attachment = o.attachment as LegacyFileRef | null | undefined;
        if (!attachment?.id) continue;
        const dataUrl = fileMap.get(attachment.id);
        if (typeof dataUrl !== "string" || !dataUrl.includes(",")) continue;

        setImportMsg(
          `Uploading order receipts (${uploadedReceipts + 1})...`
        );
        try {
          const receiptFile = dataUrlToFile(
            dataUrl,
            attachment.name,
            attachment.type
          );
          const fd = new FormData();
          fd.append("orderId", String(o.id));
          fd.append("file", receiptFile);
          const res = await fetch("/api/admin/receipts/upload", {
            method: "POST",
            body: fd,
          });
          if (res.ok) uploadedReceipts += 1;
          else skippedReceipts += 1;
        } catch {
          skippedReceipts += 1;
        }
      }

      setImportMsg(
        `Done! Imported ${totalProducts} products, ${totalCustomers} customers, ${totalOrders} orders. Uploaded ${uploadedPhotos} photos & ${uploadedReceipts} receipts` +
          (skippedPhotos + skippedReceipts > 0
            ? ` (${skippedPhotos + skippedReceipts} files skipped — check R2 env or >5MB).`
            : ".")
      );
      router.refresh();
    } catch (err) {
      setImportMsg(
        err instanceof Error ? err.message : "Failed to import backup JSON."
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSaveSettings}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-base font-semibold text-zinc-900">
          {t.settings.storeHeading}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              {t.settings.brandLabel}
            </span>
            <input
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder={t.settings.brandPlaceholder}
              className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              {t.settings.bankNameLabel}
            </span>
            <input
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder={t.settings.bankNamePlaceholder}
              className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              {t.settings.bankAccLabel}
            </span>
            <input
              value={bankAccountNo}
              onChange={(e) => setBankAccountNo(e.target.value)}
              placeholder={t.settings.bankAccPlaceholder}
              className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              {t.settings.bankHolderLabel}
            </span>
            <input
              value={bankAccountHolder}
              onChange={(e) => setBankAccountHolder(e.target.value)}
              placeholder={t.settings.bankHolderPlaceholder}
              className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              {t.settings.refundPolicyLabel}
            </span>
            <textarea
              rows={3}
              value={refundPolicyText}
              onChange={(e) => setRefundPolicyText(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
            />
          </label>
        </div>

        <div className="rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600">
          {t.settings.shippingNote}
        </div>

        <div className="flex items-center justify-between">
          {settingsMsg ? (
            <p className="text-sm font-medium text-emerald-700">
              {settingsMsg}
            </p>
          ) : (
            <span />
          )}
          <MotionButton
            type="submit"
            variant="primary"
            haptic="none"
            loading={isPending}
            success={savedRecent}
            className="rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            {!isPending && !savedRecent && <Save className="h-4 w-4" />}
            {isPending
              ? t.settings.saving
              : savedRecent
                ? t.settings.saved
                : t.settings.saveBtn}
          </MotionButton>
        </div>
      </form>

      {/* Admin Security: Passkeys & Active Sessions */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
              <ShieldAlert className="h-4 w-4 text-zinc-600" />
              {t.settings.securityHeading}
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              {t.settings.securitySub}
            </p>
            {security.email && (
              <p className="mt-2 text-xs text-zinc-500">
                {t.settings.signedInAs}:{" "}
                <span className="font-medium text-zinc-800">
                  {security.email}
                </span>
              </p>
            )}
          </div>
        </div>

        {securityMsg && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {securityMsg}
          </p>
        )}

        <div className="mt-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {t.settings.passkeysHeading} ({security.passkeys.length})
          </h3>
          {security.passkeys.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-200 px-4 py-3 text-sm text-zinc-500">
              {t.settings.noPasskeys}
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
              {security.passkeys.map((pk) => {
                const isRevoking = securityPending === pk.credentialID;
                const shortId =
                  pk.credentialID.length > 18
                    ? `${pk.credentialID.slice(0, 10)}...${pk.credentialID.slice(-6)}`
                    : pk.credentialID;
                return (
                  <li
                    key={pk.credentialID}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <KeyRound className="h-4 w-4 shrink-0 text-zinc-500" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="text-xs font-medium text-zinc-800">
                            {shortId}
                          </code>
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                            {pk.credentialBackedUp
                              ? t.settings.syncedBadge
                              : t.settings.deviceBoundBadge}
                          </span>
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-500">
                            {pk.credentialDeviceType}
                          </span>
                        </div>
                        {pk.transports && (
                          <p className="mt-0.5 text-xs text-zinc-400">
                            {pk.transports}
                          </p>
                        )}
                      </div>
                    </div>
                    <MotionButton
                      type="button"
                      disabled={securityPending !== null}
                      onClick={async () => {
                        const msg =
                          security.passkeys.length <= 1
                            ? t.settings.revokeLastWarning
                            : t.settings.revokePasskeyConfirm;
                        if (!window.confirm(msg)) return;
                        setSecurityMsg(null);
                        setSecurityPending(pk.credentialID);
                        try {
                          await revokePasskeyAction(pk.credentialID);
                          hapticSuccess();
                          router.refresh();
                        } catch (err) {
                          hapticError();
                          setSecurityMsg(
                            err instanceof Error
                              ? err.message
                              : "Unable to revoke passkey."
                          );
                        } finally {
                          setSecurityPending(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {isRevoking
                        ? t.settings.revoking
                        : t.settings.revokePasskeyBtn}
                    </MotionButton>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-100 pt-5">
          <div>
            <p className="text-sm font-medium text-zinc-900">
              {t.settings.revokeAllHeading}
            </p>
            <p className="text-xs text-zinc-500">{t.settings.revokeAllSub}</p>
          </div>
          <MotionButton
            type="button"
            disabled={securityPending !== null}
            onClick={async () => {
              if (!window.confirm(t.settings.revokeAllConfirm)) return;
              setSecurityMsg(null);
              setSecurityPending("all-sessions");
              try {
                await revokeAllSessionsAction();
              } catch (err) {
                hapticError();
                setSecurityMsg(
                  err instanceof Error
                    ? err.message
                    : "Unable to revoke active sessions."
                );
                setSecurityPending(null);
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            {securityPending === "all-sessions"
              ? t.settings.revoking
              : t.settings.revokeAllBtn}
          </MotionButton>
        </div>
      </section>

      {/* Legacy Jewelry Order Book JSON Backup Importer (Chunked) */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-zinc-900">
          {t.settings.importHeading}
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          Exported from your previous ChatGPT IndexedDB app (
          <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs">
            备份与还原 → 下载完整备份
          </code>
          ). Parses in your browser and uploads records and photos in small
          batches so large backups never hit Vercel&apos;s body size limit.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-100 ${
              importing ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <UploadCloud className="h-4 w-4" />
            {importing ? t.settings.importing : t.settings.importBtn}
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              disabled={importing}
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
