"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { createManualOrderAction } from "@/app/admin/actions";
import { formatMYR, RING_SIZES } from "@/lib/format";

interface ProductOption {
  id: string;
  name: string;
  spec: string;
  priceCents: number;
  ringSizes: string[] | null;
  ringOtherSize: boolean;
}

export function ManualOrderForm({ products }: { products: ProductOption[] }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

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

  const selectedProduct = products.find((p) => p.id === productId);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      try {
        const res = await createManualOrderAction({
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
        });
        setMessage(`Created order ${res.code}`);
        setCustomerName("");
        setIg("");
        setPhone("");
        setAddress("");
        setNotes("");
        setOpen(false);
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "Failed to create order");
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        {message && (
          <p className="text-sm font-medium text-emerald-700">{message}</p>
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="ml-auto inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          <Plus className="h-4 w-4" />
          {open ? "Close Form" : "New Manual Order"}
        </button>
      </div>

      {open && (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:grid-cols-2"
        >
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Customer Name *
            </span>
            <input
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Instagram Handle
            </span>
            <input
              value={ig}
              onChange={(e) => setIg(e.target.value)}
              placeholder="@handle"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Phone
            </span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Malaysia Shipping Region
            </span>
            <select
              value={shippingRegion}
              onChange={(e) =>
                setShippingRegion(e.target.value as "WEST_MY" | "EAST_MY")
              }
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            >
              <option value="WEST_MY">West Malaysia (Free Shipping)</option>
              <option value="EAST_MY">East Malaysia (+RM 7.00)</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Shipping Address
            </span>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Product / Variant *
            </span>
            <select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            >
              {products.length === 0 ? (
                <option value="">Add a product first</option>
              ) : (
                products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.spec} ({formatMYR(p.priceCents)})
                  </option>
                ))
              )}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                Quantity *
              </span>
              <input
                type="number"
                min={1}
                max={9999}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                Batch
              </span>
              <input
                value={batch}
                onChange={(e) => setBatch(e.target.value)}
                placeholder="e.g. 2026-11B"
                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
              />
            </label>
          </div>

          {selectedProduct?.ringSizes && (
            <div className="grid grid-cols-2 gap-3 sm:col-span-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  Ring Size
                </span>
                <select
                  value={ringSize}
                  onChange={(e) => setRingSize(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                >
                  <option value="">Select size</option>
                  {(selectedProduct.ringSizes.length
                    ? selectedProduct.ringSizes
                    : RING_SIZES
                  ).map((s) => (
                    <option key={s} value={s}>
                      Size {s}
                    </option>
                  ))}
                  {selectedProduct.ringOtherSize && (
                    <option value="other">Other / Custom Size</option>
                  )}
                </select>
              </label>
              {ringSize === "other" && (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    Custom Size Detail
                  </span>
                  <input
                    required
                    value={customSize}
                    onChange={(e) => setCustomSize(e.target.value)}
                    placeholder="e.g. Size 9"
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                  />
                </label>
              )}
            </div>
          )}

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Discount (MYR)
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discountMYR}
              onChange={(e) => setDiscountMYR(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-700">
              Order Notes
            </span>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>

          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={isPending || products.length === 0}
              className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {isPending ? "Creating..." : "Create Order (Pending)"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
