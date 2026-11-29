"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Gem, Plus, X } from "lucide-react";
import { createManualOrderAction } from "@/app/admin/actions";
import { formatMYR } from "@/lib/format";
import { hapticError, hapticSuccess } from "@/lib/haptics";
import type { CustomerRow } from "./CustomersManager";
import { FloatingSheet } from "./FloatingSheet";
import { useLocale } from "./LocaleProvider";
import { MotionButton } from "./MotionButton";
import {
  ProductPickerModal,
  type PickerProductOption,
} from "./ProductPickerModal";

export function ManualOrderForm({
  products,
  customers = [],
}: {
  products: PickerProductOption[];
  customers?: CustomerRow[];
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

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
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [ringSize, setRingSize] = useState("");
  const [customSize, setCustomSize] = useState("");
  const [customColor, setCustomColor] = useState("");
  const [customFeeMYR, setCustomFeeMYR] = useState("0");

  const selectedProduct = products.find((p) => p.id === productId);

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
          productId,
          qty,
          ringSize,
          customSize,
          customColor,
          customFeeMYR,
        });
        setMessage(`Created order ${res.code}`);
        hapticSuccess();
        setCustomerId("");
        setCustomerName("");
        setIg("");
        setPhone("");
        setAddress("");
        setNotes("");
        setCustomSize("");
        setCustomColor("");
        setCustomFeeMYR("0");
        setOpen(false);
      } catch (err) {
        hapticError();
        setMessage(err instanceof Error ? err.message : "Failed to create order");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          {t.orders.title}
        </h1>
        <MotionButton
          type="button"
          variant="primary"
          onClick={() => setOpen((v) => !v)}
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
          className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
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
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.manualOrder.addressPlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>

              <div className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.manualOrder.productLabel}
                </span>
                <button
                  type="button"
                  disabled={products.length === 0}
                  onClick={() => setPickerOpen(true)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-left text-sm hover:border-zinc-400 disabled:opacity-50"
                >
                  {selectedProduct ? (
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-zinc-200 bg-zinc-50">
                        {(selectedProduct.spec.trim() === ""
                          ? selectedProduct.coverPhotoKey
                          : selectedProduct.photoKey) ? (
                          <img
                            src={`/api/admin/products/photo?key=${encodeURIComponent(
                              (selectedProduct.spec.trim() === ""
                                ? selectedProduct.coverPhotoKey
                                : selectedProduct.photoKey)!
                            )}`}
                            alt={selectedProduct.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Gem className="h-3.5 w-3.5 text-zinc-300" />
                        )}
                      </div>
                      <span className="truncate font-medium text-zinc-900">
                        {selectedProduct.name}
                        {selectedProduct.spec
                          ? ` · ${selectedProduct.spec}`
                          : ""}{" "}
                        ({formatMYR(selectedProduct.priceCents)})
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

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    {t.manualOrder.qtyLabel}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                  />
                </label>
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
              </div>

              {selectedProduct &&
                ((selectedProduct.ringSizes?.length ?? 0) > 0 ||
                  selectedProduct.ringOtherSize) && (
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-medium text-zinc-700">
                      {t.manualOrder.ringSizeLabel}
                    </span>
                    <select
                      value={ringSize}
                      onChange={(e) => setRingSize(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
                    >
                      <option value="">{t.manualOrder.selectSize}</option>
                      {(selectedProduct.ringSizes ?? []).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                      {selectedProduct.ringOtherSize && (
                        <option value="other">{t.manualOrder.otherSize}</option>
                      )}
                    </select>
                  </label>
                )}

              {/* Customization (Available for ANY product) */}
              <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 sm:col-span-2">
                <p className="text-xs font-semibold text-zinc-700">
                  {t.manualOrder.customizationHeading}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-zinc-700">
                      {t.manualOrder.customSizeLabel}
                    </span>
                    <input
                      value={customSize}
                      onChange={(e) => setCustomSize(e.target.value)}
                      placeholder={t.manualOrder.customSizePlaceholder}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-zinc-700">
                      {t.manualOrder.customColorLabel}
                    </span>
                    <input
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      placeholder={t.manualOrder.customColorPlaceholder}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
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
                      value={customFeeMYR}
                      onChange={(e) => setCustomFeeMYR(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                </div>
              </div>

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
              <label className="block">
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

      {pickerOpen && (
        <ProductPickerModal
          products={products}
          selectedId={productId}
          onSelect={(chosen) => {
            setProductId(chosen.id);
            setRingSize("");
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
