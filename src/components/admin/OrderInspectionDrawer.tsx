"use client";

import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Gem,
  Printer,
  Trash2,
  Truck,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import {
  reviewOrderStatusAction,
  softDeleteOrderAction,
} from "@/app/admin/actions";
import {
  formatCost,
  formatMYR,
  ORDER_STATUS_META,
} from "@/lib/format";
import { hapticError, hapticSuccess, hapticTap, hapticWarning } from "@/lib/haptics";
import {
  useBackToClose,
  useHorizontalSwipeDismiss,
} from "@/lib/use-back-to-close";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { ImageLightbox } from "./ImageLightbox";
import { useLocale } from "./LocaleProvider";
import { MotionButton } from "./MotionButton";

export interface AdminOrderRecord {
  id: string;
  code: string;
  orderDate: string;
  batch: string;
  tracking: string;
  status: keyof typeof ORDER_STATUS_META;
  shippingRegion: "WEST_MY" | "EAST_MY";
  shippingCents: number;
  discountCents: number;
  customerName: string;
  ig: string;
  phone: string;
  address: string;
  notes: string;
  customerNotes: string;
  receiptKey: string | null;
  receiptMime: string | null;
  receiptName: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | string | null;
  totalCents: number;
  lines: Array<{
    id: string;
    name: string;
    spec: string;
    supplier: string;
    qty: number;
    bought: number;
    costCents: number;
    costCurrency: string;
    priceCents: number;
    ringSize: string;
    customSize: string;
    customColor: string;
    customFeeCents: number;
    photoKey: string | null;
  }>;
}

export function OrderInspectionDrawer({
  order,
  onClose,
  onPrint,
}: {
  order: AdminOrderRecord | null;
  onClose: () => void;
  onPrint?: (order: AdminOrderRecord) => void;
}) {
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [tracking, setTracking] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [enlargedImage, setEnlargedImage] = useState<{
    src: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  useEffect(() => {
    if (!order) return;
    setTracking(order.tracking ?? "");
    setReviewNote("");
    setPendingAction(null);
    setReceiptUrl(null);
    setReceiptError(null);

    if (order.receiptKey) {
      fetch(`/api/admin/receipts/${order.id}`)
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Failed to load receipt");
          setReceiptUrl(data.url);
        })
        .catch((err) => {
          setReceiptError(
            err instanceof Error ? err.message : "Could not load receipt."
          );
        });
    }
  }, [order]);

  async function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !order) return;
    setUploading(true);
    setReceiptError(null);
    try {
      const fd = new FormData();
      fd.append("orderId", order.id);
      fd.append("file", file);
      const res = await fetch("/api/admin/receipts/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      const signed = await fetch(`/api/admin/receipts/${order.id}`);
      const signedData = await signed.json();
      if (signed.ok) {
        setReceiptUrl(signedData.url);
        hapticSuccess();
      }
    } catch (err) {
      hapticError();
      setReceiptError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function handleStatus(
    nextStatus: "APPROVED" | "REJECTED" | "SHIPPED" | "CANCELLED"
  ) {
    if (!order) return;
    setPendingAction(nextStatus);
    startTransition(async () => {
      try {
        await reviewOrderStatusAction({
          orderId: order.id,
          nextStatus,
          note: reviewNote,
          tracking,
        });
        if (nextStatus === "APPROVED" || nextStatus === "SHIPPED") {
          hapticSuccess();
        } else {
          hapticWarning();
        }
        onClose();
      } catch {
        hapticError();
      } finally {
        setPendingAction(null);
      }
    });
  }

  function handleDelete() {
    if (!order) return;
    setPendingAction("DELETE");
    startTransition(async () => {
      try {
        await softDeleteOrderAction(order.id);
        hapticWarning();
        onClose();
      } catch {
        hapticError();
      } finally {
        setPendingAction(null);
      }
    });
  }

  const statusMeta = order ? ORDER_STATUS_META[order.status] : null;
  useScrollLock(Boolean(order));
  useBackToClose(Boolean(order), onClose);
  const swipeHandlers = useHorizontalSwipeDismiss("right", onClose);

  return (
    <AnimatePresence>
      {order && statusMeta && (
        <div className="fixed inset-0 z-50 flex justify-end print:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 touch-none bg-zinc-950/45 backdrop-blur-[1px]"
            onClick={onClose}
          />

          <motion.section
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            role="dialog"
            aria-label={`Inspect order ${order.code}`}
            className="relative z-10 flex h-full w-full max-w-4xl flex-col overscroll-contain bg-white shadow-2xl"
            {...swipeHandlers}
          >
        {/* Header */}
        <header className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold text-zinc-900">
                {order.code}
              </h2>
              <span
                className={`inline-flex shrink-0 whitespace-nowrap items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
              >
                {t.status[order.status]}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500">
              {order.orderDate}
              {order.batch ? ` · Batch ${order.batch}` : ""} ·{" "}
              {order.shippingRegion === "EAST_MY"
                ? "East Malaysia (+RM 7.00)"
                : "West Malaysia (Free Shipping)"}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {onPrint && (
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onPrint(order);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900"
                aria-label={t.drawer.printInvoice}
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.drawer.printInvoice}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              aria-label="Close inspection drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Side-by-side body (Jakob's Law) */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-2">
          {/* Left: Private Receipt Viewer */}
          <div className="flex flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900">
                {t.drawer.receiptTitle}
              </h3>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? t.drawer.uploading : t.drawer.uploadReceipt}
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  className="hidden"
                  onChange={handleReceiptUpload}
                  disabled={uploading}
                />
              </label>
            </div>

            {receiptError && (
              <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {receiptError}
              </p>
            )}

            {receiptUrl ? (
              <div className="flex flex-1 flex-col gap-3">
                {order.receiptMime === "application/pdf" ? (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white p-6 text-center">
                    <FileText className="mb-2 h-10 w-10 text-zinc-400" />
                    <p className="text-sm font-medium text-zinc-800">
                      {order.receiptName || "receipt.pdf"}
                    </p>
                    <a
                      href={receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white"
                    >
                      Open PDF (15m signed link)
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ) : (
                  <div className="relative flex-1 overflow-hidden rounded-xl border border-zinc-200 bg-white">
                    <img
                      src={receiptUrl}
                      alt={`Receipt for ${order.code}`}
                      className="h-full max-h-96 w-full object-contain"
                    />
                  </div>
                )}
                <p className="text-[11px] text-zinc-500">
                  Pre-signed URL expires in 15 minutes. Never cached publicly.
                </p>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center">
                <p className="text-sm font-medium text-zinc-700">
                  No receipt uploaded yet
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Accepts JPG, PNG, or PDF up to 5MB.
                </p>
              </div>
            )}
          </div>

          {/* Right: Order Totals, Line Items & Audit */}
          <div className="space-y-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-zinc-900">Customer</h3>
              <p className="mt-1 text-sm font-medium text-zinc-800">
                {order.customerName}
                {order.ig ? (
                  <span className="ml-2 text-zinc-500">@{order.ig.replace(/^@/, "")}</span>
                ) : null}
              </p>
              {order.phone && (
                <p className="text-xs text-zinc-600">Tel: {order.phone}</p>
              )}
              {order.address && (
                <p className="mt-1 whitespace-pre-line text-xs text-zinc-600">
                  {order.address}
                </p>
              )}
              {order.notes && (
                <p className="mt-2 rounded-lg bg-zinc-50 p-2 text-xs text-zinc-600">
                  Note: {order.notes}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <h3 className="mb-3 text-sm font-semibold text-zinc-900">
                Line Items ({order.lines.length})
              </h3>
              <div className="divide-y divide-zinc-100">
                {order.lines.map((line) => (
                  <div key={line.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                          {line.photoKey ? (
                            <button
                              type="button"
                              onClick={() => {
                                hapticTap();
                                setEnlargedImage({
                                  src: `/api/admin/products/photo?key=${encodeURIComponent(line.photoKey!)}`,
                                  title: `${line.name} · ${line.spec}`,
                                  subtitle: `× ${line.qty}`,
                                });
                              }}
                              aria-label={`Enlarge ${line.name} photo`}
                              className="h-full w-full cursor-zoom-in transition hover:opacity-90 active:scale-95"
                            >
                              <img
                                src={`/api/admin/products/photo?key=${encodeURIComponent(line.photoKey)}`}
                                alt={line.name}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ) : (
                            <Gem className="h-4 w-4 text-zinc-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-900">
                            {line.name} · {line.spec}
                          </p>
                          <p className="text-xs text-zinc-500">
                            Qty: {line.qty} (Ordered: {line.bought})
                            {line.ringSize ? ` · Size ${line.ringSize}` : ""}
                            {line.customSize ? ` · Custom: ${line.customSize}` : ""}
                            {line.customColor ? ` · Color: ${line.customColor}` : ""}
                            {line.customFeeCents > 0
                              ? ` (+${formatMYR(line.customFeeCents)})`
                              : ""}
                          </p>
                          <p className="text-xs text-zinc-400">
                            Factory cost:{" "}
                            {formatCost(line.costCents, line.costCurrency)}
                            {line.supplier ? ` · ${line.supplier}` : ""}
                          </p>
                        </div>
                      </div>
                      <p className="shrink-0 text-sm font-semibold text-zinc-900">
                        {formatMYR(line.priceCents * line.qty + line.customFeeCents)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-1 border-t border-zinc-200 pt-3 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Shipping</span>
                  <span>{formatMYR(order.shippingCents)}</span>
                </div>
                {order.discountCents > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Discount</span>
                    <span>-{formatMYR(order.discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-zinc-900">
                  <span>Order Total</span>
                  <span>{formatMYR(order.totalCents)}</span>
                </div>
              </div>
            </div>

            {/* Tracking & Review Note */}
            <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  Tracking Number (Optional)
                </span>
                <input
                  type="text"
                  value={tracking}
                  onChange={(e) => setTracking(e.target.value)}
                  placeholder="e.g. J&T / PosLaju tracking"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  Audit Note (Recorded with your Admin ID)
                </span>
                <input
                  type="text"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="e.g. DuitNow verified, or reason for rejection"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </label>
              {order.reviewedBy && (
                <p className="text-[11px] text-zinc-400">
                  Last reviewed by {order.reviewedBy}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions — Fitts's Law: Uniform primary buttons separated from destructive actions */}
        <footer className="flex flex-col gap-3 border-t border-zinc-200 bg-zinc-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
            <MotionButton
              type="button"
              variant="emerald"
              haptic="none"
              disabled={isPending}
              loading={isPending && pendingAction === "APPROVED"}
              onClick={() => handleStatus("APPROVED")}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              {!(isPending && pendingAction === "APPROVED") && (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              {t.drawer.approvePayment}
            </MotionButton>
            <MotionButton
              type="button"
              variant="amber"
              haptic="none"
              disabled={isPending}
              loading={isPending && pendingAction === "REJECTED"}
              onClick={() => handleStatus("REJECTED")}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              {!(isPending && pendingAction === "REJECTED") && (
                <XCircle className="h-4 w-4 shrink-0" />
              )}
              {t.drawer.rejectReceipt}
            </MotionButton>
            <MotionButton
              type="button"
              variant="primary"
              haptic="none"
              disabled={isPending}
              loading={isPending && pendingAction === "SHIPPED"}
              onClick={() => handleStatus("SHIPPED")}
              className="col-span-2 rounded-xl px-4 py-2.5 text-sm font-semibold sm:col-span-1"
            >
              {!(isPending && pendingAction === "SHIPPED") && (
                <Truck className="h-4 w-4 shrink-0" />
              )}
              {t.drawer.markShipped}
            </MotionButton>
          </div>

          {/* Physically separated destructive zone */}
          <div className="flex items-center justify-end gap-2 border-t border-zinc-200 pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
            <MotionButton
              type="button"
              variant="secondary"
              haptic="none"
              disabled={isPending}
              loading={isPending && pendingAction === "CANCELLED"}
              onClick={() => handleStatus("CANCELLED")}
              className="rounded-lg px-3 py-2 text-xs font-medium"
            >
              {t.drawer.cancelOrder}
            </MotionButton>
            <MotionButton
              type="button"
              variant="danger"
              haptic="none"
              disabled={isPending}
              loading={isPending && pendingAction === "DELETE"}
              onClick={handleDelete}
              className="rounded-lg px-3 py-2 text-xs font-medium"
            >
              {!(isPending && pendingAction === "DELETE") && (
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
              )}
              {t.drawer.deleteOrder}
            </MotionButton>
          </div>
        </footer>
          </motion.section>
        </div>
      )}
      <ImageLightbox
        image={enlargedImage}
        onClose={() => setEnlargedImage(null)}
        zIndexClass="z-[60]"
      />
    </AnimatePresence>
  );
}
