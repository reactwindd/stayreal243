"use client";

import { useMemo, useState, useTransition } from "react";
import { ChevronDown, Gem, Plus, Trash2, X } from "lucide-react";
import { createManualOrderAction } from "@/app/admin/actions";
import { computeOrderTotalCents, formatMYR, toCents } from "@/lib/format";
import { hapticError, hapticSuccess, hapticTap } from "@/lib/haptics";
import type { CustomerRow } from "./CustomersManager";
import { FloatingSheet } from "./FloatingSheet";
import { useLocale } from "./LocaleProvider";
import { MotionButton } from "./MotionButton";
import {
  ProductPickerModal,
  type PickerProductOption,
} from "./ProductPickerModal";

interface ManualOrderDraftItem {
  uid: string;
  productId: string;
  caratLabel: string;
  qty: number;
  ringSize: string;
  customOpen: boolean;
  customSize: string;
  customColor: string;
  customFeeMYR: string;
}

function createDraftItem(product?: PickerProductOption): ManualOrderDraftItem {
  return {
    uid: crypto.randomUUID(),
    productId: product?.id ?? "",
    caratLabel: product?.caratOptions?.[0]?.label ?? "",
    qty: 1,
    ringSize: "",
    customOpen: false,
    customSize: "",
    customColor: "",
    customFeeMYR: "0",
  };
}

export function ManualOrderForm({
  products,
  customers = [],
}: {
  products: PickerProductOption[];
  customers?: CustomerRow[];
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<
    { mode: "add" } | { mode: "replace"; uid: string } | null
  >(null);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [ig, setIg] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [shippingRegion, setShippingRegion] = useState<"WEST_MY" | "EAST_MY">(
    "WEST_MY"
  );
  const [batch, setBatch] = useState("");
  const [discountMYR, setDiscountMYR] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ManualOrderDraftItem[]>(() => [
    createDraftItem(products[0]),
  ]);

  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const resolvedPreviewLines = useMemo(
    () =>
      items.map((item) => {
        const prod = productById.get(item.productId);
        const carats = prod?.caratOptions ?? [];
        const selectedCarat =
          carats.length > 0
            ? carats.find((c) => c.label === item.caratLabel) ?? carats[0]
            : undefined;
        const unitPriceCents =
          selectedCarat?.priceCents ?? prod?.priceCents ?? 0;
        const safeQty =
          Number.isFinite(item.qty) && item.qty >= 1
            ? Math.min(9999, Math.floor(item.qty))
            : 1;
        const customFeeCents = toCents(item.customFeeMYR || "0");
        return {
          item,
          product: prod,
          carats,
          selectedCarat,
          unitPriceCents,
          safeQty,
          customFeeCents,
          subtotalCents: unitPriceCents * safeQty,
        };
      }),
    [items, productById]
  );

  const totalCustomFeeCents = resolvedPreviewLines.reduce(
    (sum, line) => sum + line.customFeeCents,
    0
  );
  const discountCents = toCents(discountMYR || "0");
  const shippingCents = shippingRegion === "EAST_MY" ? 700 : 0;
  const totalCents = computeOrderTotalCents({
    shippingCents,
    discountCents,
    lines: resolvedPreviewLines.map((line) => ({
      priceCents: line.unitPriceCents,
      qty: line.safeQty,
      customFeeCents: line.customFeeCents,
    })),
  });

  function updateItem(
    uid: string,
    updater: (prev: ManualOrderDraftItem) => ManualOrderDraftItem
  ) {
    setItems((prev) => prev.map((it) => (it.uid === uid ? updater(it) : it)));
  }

  function removeItem(uid: string) {
    hapticTap();
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.uid !== uid) : prev));
  }

  function handleSelectSavedCustomer(id: string) {
    setCustomerId(id);
    const found = customers.find((c) => c.id === id);
    if (!found) return;
    setCustomerName(found.name);
    setIg(found.ig);
    setPhone(found.phone);
    setAddress(found.address);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setFormError(null);

    const missingProduct = items.some((it) => !it.productId.trim());
    if (missingProduct) {
      hapticError();
      setFormError(t.manualOrder.chooseProductBtn);
      return;
    }

    startTransition(async () => {
      try {
        const res = await createManualOrderAction({
          customerId: customerId || undefined,
          customerName,
          ig,
          phone,
          address,
          shippingRegion,
          batch,
          discountMYR,
          notes,
          items: items.map((it) => {
            const prod = productById.get(it.productId);
            const carats = prod?.caratOptions ?? [];
            const selectedCarat =
              carats.length > 0
                ? carats.find((c) => c.label === it.caratLabel) ?? carats[0]
                : undefined;
            return {
              productId: it.productId,
              qty:
                Number.isFinite(it.qty) && it.qty >= 1
                  ? Math.min(9999, Math.floor(it.qty))
                  : 1,
              caratLabel: selectedCarat?.label ?? "",
              ringSize: it.ringSize,
              customSize: it.customSize,
              customColor: it.customColor,
              customFeeMYR: it.customFeeMYR || "0",
            };
          }),
        });
        setMessage(`Created order ${res.code}`);
        hapticSuccess();
        setCustomerId("");
        setCustomerName("");
        setIg("");
        setPhone("");
        setAddress("");
        setDiscountMYR("0");
        setNotes("");
        setItems([createDraftItem(products[0])]);
        setOpen(false);
      } catch (err) {
        hapticError();
        setFormError(
          err instanceof Error ? err.message : "Failed to create order"
        );
      }
    });
  }

  const pickerSelectedId =
    pickerTarget?.mode === "replace"
      ? items.find((i) => i.uid === pickerTarget.uid)?.productId ?? ""
      : "";

  return (
    <div className="space-y-4 print:hidden">
      <div className="flex items-center justify-between gap-3">
        <h1 className="admin-page-title min-w-0 truncate text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          {t.orders.title}
        </h1>
        <MotionButton
          type="button"
          variant="primary"
          onClick={() => {
            setFormError(null);
            setOpen((v) => !v);
          }}
          className="shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {open ? t.orders.closeForm : t.orders.newManualOrder}
        </MotionButton>
      </div>

      {message && (
        <p className="text-sm font-medium text-emerald-700">{message}</p>
      )}

      <FloatingSheet
        open={open}
        onClose={() => setOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form
          onSubmit={handleSubmit}
          className="max-h-[92vh] w-full overflow-y-auto overscroll-contain rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900">
              {t.orders.newManualOrder}
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {customers.length > 0 && (
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.manualOrder.selectCustomerLabel}
                </span>
                <select
                  value={customerId}
                  onChange={(e) => handleSelectSavedCustomer(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-sm"
                >
                  <option value="">
                    {t.manualOrder.selectCustomerPlaceholder}
                  </option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.ig ? ` (@${c.ig.replace(/^@/, "")})` : ""}
                      {c.phone ? ` · ${c.phone}` : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.manualOrder.customerNameLabel}
              </span>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t.manualOrder.customerNamePlaceholder}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.manualOrder.igLabel}
              </span>
              <input
                value={ig}
                onChange={(e) => setIg(e.target.value)}
                placeholder={t.manualOrder.igPlaceholder}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.manualOrder.phoneLabel}
              </span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.manualOrder.phonePlaceholder}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.manualOrder.regionLabel}
              </span>
              <select
                value={shippingRegion}
                onChange={(e) =>
                  setShippingRegion(e.target.value as "WEST_MY" | "EAST_MY")
                }
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="WEST_MY">{t.manualOrder.westMy}</option>
                <option value="EAST_MY">{t.manualOrder.eastMy}</option>
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.manualOrder.addressLabel}
              </span>
              <textarea
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t.manualOrder.addressPlaceholder}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm leading-relaxed"
              />
            </label>

            {/* Multi-Item Lines Section */}
            <div className="space-y-3 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
                  {t.manualOrder.itemsHeading} ({items.length})
                </span>
                <button
                  type="button"
                  disabled={products.length === 0 || items.length >= 50}
                  onClick={() => {
                    hapticTap();
                    setPickerTarget({ mode: "add" });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
                >
                  {t.manualOrder.addItemBtn}
                </button>
              </div>

              {resolvedPreviewLines.map(
                (
                  {
                    item,
                    product,
                    carats,
                    selectedCarat,
                    unitPriceCents,
                    customFeeCents,
                    subtotalCents,
                  },
                  idx
                ) => (
                  <div
                    key={item.uid}
                    className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/40 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-700">
                        {t.manualOrder.itemNumberPrefix} #{idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold tabular-nums text-zinc-900">
                          {formatMYR(subtotalCents + customFeeCents)}
                        </span>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItem(item.uid)}
                            aria-label={t.manualOrder.removeItemBtn}
                            className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-8">
                        <span className="mb-1 block text-xs font-medium text-zinc-700">
                          {t.manualOrder.productLabel}
                        </span>
                        <button
                          type="button"
                          disabled={products.length === 0}
                          onClick={() =>
                            setPickerTarget({ mode: "replace", uid: item.uid })
                          }
                          className="flex w-full items-center justify-between gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-left text-sm hover:border-zinc-400 disabled:opacity-50"
                        >
                          {product ? (
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-zinc-200 bg-zinc-50">
                                {(product.photoKey ??
                                  product.coverPhotoKey ??
                                  product.coverPhotoKeys?.[0]) ? (
                                  <img
                                    src={`/api/admin/products/photo?key=${encodeURIComponent(
                                      (product.photoKey ??
                                        product.coverPhotoKey ??
                                        product.coverPhotoKeys?.[0])!
                                    )}`}
                                    alt={product.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <Gem className="h-3.5 w-3.5 text-zinc-300" />
                                )}
                              </div>
                              <span className="truncate font-medium text-zinc-900">
                                {product.name}
                                {selectedCarat
                                  ? ` · ${selectedCarat.label}`
                                  : product.productType === "RING" &&
                                      product.caratSize &&
                                      product.caratSize.toLowerCase() !==
                                        product.spec.toLowerCase()
                                    ? ` · ${product.caratSize}`
                                    : ""}
                                {product.spec ? ` · ${product.spec}` : ""} (
                                {formatMYR(unitPriceCents)})
                              </span>
                            </div>
                          ) : (
                            <span className="text-zinc-400">
                              {products.length === 0
                                ? t.manualOrder.addProductFirst
                                : t.manualOrder.chooseProductBtn}
                            </span>
                          )}
                          <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
                        </button>
                      </div>

                      <label className="block sm:col-span-4">
                        <span className="mb-1 block text-xs font-medium text-zinc-700">
                          {t.manualOrder.qtyLabel}
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={9999}
                          value={item.qty}
                          onChange={(e) =>
                            updateItem(item.uid, (prev) => ({
                              ...prev,
                              qty: Number(e.target.value),
                            }))
                          }
                          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                    </div>

                    {(carats.length > 0 ||
                      (product &&
                        ((product.ringSizes?.length ?? 0) > 0 ||
                          product.ringOtherSize))) && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {carats.length > 0 && (
                          <label className="block">
                            <span className="mb-1 block text-xs font-medium text-zinc-700">
                              {t.manualOrder.caratSizeLabel}
                            </span>
                            <select
                              value={selectedCarat?.label ?? ""}
                              onChange={(e) =>
                                updateItem(item.uid, (prev) => ({
                                  ...prev,
                                  caratLabel: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                            >
                              {carats.map((c) => (
                                <option key={c.label} value={c.label}>
                                  {c.label} — {formatMYR(c.priceCents)}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}

                        {product &&
                          ((product.ringSizes?.length ?? 0) > 0 ||
                            product.ringOtherSize) && (
                            <label className="block">
                              <span className="mb-1 block text-xs font-medium text-zinc-700">
                                {t.manualOrder.ringSizeLabel}
                              </span>
                              <select
                                value={item.ringSize}
                                onChange={(e) =>
                                  updateItem(item.uid, (prev) => ({
                                    ...prev,
                                    ringSize: e.target.value,
                                  }))
                                }
                                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                              >
                                <option value="">
                                  {t.manualOrder.selectSize}
                                </option>
                                {(product.ringSizes ?? []).map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                                {product.ringOtherSize && (
                                  <option value="other">
                                    {t.manualOrder.otherSize}
                                  </option>
                                )}
                              </select>
                            </label>
                          )}
                      </div>
                    )}

                    {/* Collapsible Customization per Item (Collapsed by default) */}
                    <div className="rounded-xl border border-zinc-200 bg-white">
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          updateItem(item.uid, (prev) => ({
                            ...prev,
                            customOpen: !prev.customOpen,
                          }));
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-zinc-700">
                            {t.manualOrder.customizationHeading}
                          </span>
                          {(item.customSize.trim() ||
                            item.customColor.trim() ||
                            customFeeCents > 0) && (
                            <span className="h-2 w-2 rounded-full bg-zinc-900" />
                          )}
                        </div>
                        <ChevronDown
                          className={`h-4 w-4 text-zinc-500 transition-transform ${
                            item.customOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {item.customOpen && (
                        <div className="grid grid-cols-1 gap-3 border-t border-zinc-100 p-3 sm:grid-cols-3">
                          <label className="block">
                            <span className="mb-1 block text-xs font-medium text-zinc-700">
                              {t.manualOrder.customSizeLabel}
                            </span>
                            <input
                              value={item.customSize}
                              onChange={(e) =>
                                updateItem(item.uid, (prev) => ({
                                  ...prev,
                                  customSize: e.target.value,
                                }))
                              }
                              placeholder={t.manualOrder.customSizePlaceholder}
                              className="w-full rounded-xl border border-zinc-300 px-3 py-1.5 text-sm"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-xs font-medium text-zinc-700">
                              {t.manualOrder.customColorLabel}
                            </span>
                            <input
                              value={item.customColor}
                              onChange={(e) =>
                                updateItem(item.uid, (prev) => ({
                                  ...prev,
                                  customColor: e.target.value,
                                }))
                              }
                              placeholder={t.manualOrder.customColorPlaceholder}
                              className="w-full rounded-xl border border-zinc-300 px-3 py-1.5 text-sm"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-xs font-medium text-zinc-700">
                              {t.manualOrder.customFeeLabel}
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.customFeeMYR}
                              onChange={(e) =>
                                updateItem(item.uid, (prev) => ({
                                  ...prev,
                                  customFeeMYR: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-zinc-300 px-3 py-1.5 text-sm"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.manualOrder.batchLabel}
              </span>
              <input
                value={batch}
                onChange={(e) => setBatch(e.target.value)}
                placeholder={t.manualOrder.batchPlaceholder}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.manualOrder.discountLabel}
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountMYR}
                onChange={(e) => setDiscountMYR(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.manualOrder.notesLabel}
              </span>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.manualOrder.notesPlaceholder}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>

            {/* Live Order Receipt Breakdown */}
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-xs sm:col-span-2">
              <p className="mb-2.5 font-semibold uppercase tracking-wide text-zinc-500">
                {t.manualOrder.receiptTitle}
              </p>
              <div className="space-y-1.5 text-zinc-700">
                {resolvedPreviewLines.map(
                  ({
                    item,
                    product,
                    selectedCarat,
                    safeQty,
                    subtotalCents,
                  }) => (
                    <div
                      key={item.uid}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="truncate">
                        {product ? product.name : "—"}
                        {selectedCarat ? ` · ${selectedCarat.label}` : ""}
                        {product?.spec ? ` · ${product.spec}` : ""}
                        {item.ringSize ? ` · #${item.ringSize}` : ""} ×{" "}
                        {safeQty}
                      </span>
                      <span className="shrink-0 font-medium text-zinc-900">
                        {formatMYR(subtotalCents)}
                      </span>
                    </div>
                  )
                )}
                {totalCustomFeeCents > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <span>{t.manualOrder.receiptCustomFee}</span>
                    <span className="shrink-0 font-medium text-zinc-900">
                      +{formatMYR(totalCustomFeeCents)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <span>{t.manualOrder.receiptShipping}</span>
                  <span className="shrink-0 font-medium text-zinc-900">
                    {shippingCents === 0
                      ? t.manualOrder.receiptFree
                      : formatMYR(shippingCents)}
                  </span>
                </div>
                {discountCents > 0 && (
                  <div className="flex items-center justify-between gap-3 text-rose-600">
                    <span>{t.manualOrder.receiptDiscount}</span>
                    <span className="shrink-0 font-medium">
                      -{formatMYR(discountCents)}
                    </span>
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-dashed border-zinc-300 pt-2.5 text-sm font-bold text-zinc-900">
                <span>{t.manualOrder.receiptTotal}</span>
                <span>{formatMYR(totalCents)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 sm:col-span-2">
              <MotionButton
                type="button"
                variant="secondary"
                onClick={() => setOpen(false)}
                className="rounded-xl px-4 py-2.5 text-sm font-medium"
              >
                {t.products.cancel}
              </MotionButton>
              <MotionButton
                type="submit"
                variant="primary"
                haptic="none"
                loading={isPending}
                disabled={products.length === 0}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                {isPending ? t.orders.creating : t.orders.createOrderBtn}
              </MotionButton>
            </div>
          </div>
        </form>
      </FloatingSheet>

      {pickerTarget && (
        <ProductPickerModal
          products={products}
          selectedId={pickerSelectedId}
          onSelect={(chosen) => {
            if (pickerTarget.mode === "add") {
              setItems((prev) => [...prev, createDraftItem(chosen)]);
            } else {
              updateItem(pickerTarget.uid, (prev) => ({
                ...prev,
                productId: chosen.id,
                caratLabel: chosen.caratOptions?.[0]?.label ?? "",
                ringSize: "",
              }));
            }
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}
    </div>
  );
}
