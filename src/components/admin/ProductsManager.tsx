"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { upsertProductAction } from "@/app/admin/actions";
import { COST_CURRENCIES, formatCost, formatMYR } from "@/lib/format";

interface ProductRow {
  id: string;
  name: string;
  spec: string;
  supplier: string;
  category: string;
  salesCategory: string;
  costCents: number;
  costCurrency: string;
  priceCents: number;
  active: boolean;
  ringSizes: string[] | null;
  ringOtherSize: boolean;
}

export function ProductsManager({ products }: { products: ProductRow[] }) {
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [spec, setSpec] = useState("");
  const [supplier, setSupplier] = useState("");
  const [category, setCategory] = useState("");
  const [costAmount, setCostAmount] = useState("0");
  const [costCurrency, setCostCurrency] = useState("CNY");
  const [priceMYR, setPriceMYR] = useState("0");
  const [isRing, setIsRing] = useState(false);
  const [ringOtherSize, setRingOtherSize] = useState(true);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await upsertProductAction({
        name,
        spec,
        supplier,
        category,
        salesCategory: category,
        costAmount,
        costCurrency,
        priceMYR,
        active: true,
        isRing,
        ringOtherSize,
      });
      setName("");
      setSpec("");
      setSupplier("");
      setCostAmount("0");
      setPriceMYR("0");
    });
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:grid-cols-3"
      >
        <h2 className="text-sm font-semibold text-zinc-900 sm:col-span-3">
          Add Jewelry Item / Variant
        </h2>
        <input
          required
          placeholder="Product Name (e.g. Moissanite Halo Ring)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-xl border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          required
          placeholder="Variant / Spec (e.g. 925 Silver · Gold Plated)"
          value={spec}
          onChange={(e) => setSpec(e.target.value)}
          className="rounded-xl border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          placeholder="Factory / Supplier (China / Korea)"
          value={supplier}
          onChange={(e) => setSupplier(e.target.value)}
          className="rounded-xl border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          placeholder="Category (e.g. Rings, Necklaces)"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-zinc-300 px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <select
            value={costCurrency}
            onChange={(e) => setCostCurrency(e.target.value)}
            className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-medium"
          >
            {COST_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c === "CNY" ? "RMB (CNY)" : c}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Factory Cost"
            value={costAmount}
            onChange={(e) => setCostAmount(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Sale Price (MYR)"
          value={priceMYR}
          onChange={(e) => setPriceMYR(e.target.value)}
          className="rounded-xl border border-zinc-300 px-3 py-2 text-sm"
        />

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={isRing}
              onChange={(e) => setIsRing(e.target.checked)}
            />
            Enable Ring Sizes (11–22)
          </label>
          {isRing && (
            <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={ringOtherSize}
                onChange={(e) => setRingOtherSize(e.target.checked)}
              />
              Allow Custom Size
            </label>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {isPending ? "Saving..." : "Add Product"}
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3">Product & Variant</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Factory Cost</th>
                <th className="px-4 py-3">Retail (MYR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {products.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-sm text-zinc-500"
                  >
                    No products yet. Add one above or import your legacy JSON
                    backup in Settings.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-zinc-900">{p.name}</p>
                      <p className="text-xs text-zinc-500">{p.spec}</p>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {p.category || "—"}
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {p.supplier || "—"}
                    </td>
                    <td className="px-4 py-3 font-medium text-zinc-800">
                      {formatCost(p.costCents, p.costCurrency)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-zinc-900">
                      {formatMYR(p.priceCents)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
