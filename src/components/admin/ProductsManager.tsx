"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Gem, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { deleteProductAction, upsertProductAction } from "@/app/admin/actions";
import { COST_CURRENCIES, formatCost, formatMYR } from "@/lib/format";
import { useLocale } from "./LocaleProvider";
import { SquareImageCropper } from "./SquareImageCropper";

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
  photoKey: string | null;
}

export function ProductsManager({ products }: { products: ProductRow[] }) {
  const router = useRouter();
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [addOpen, setAddOpen] = useState(false);

  // Search & workflow filter state
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [currencyFilter, setCurrencyFilter] = useState("ALL");

  const distinctCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      const cat = (p.category || p.salesCategory || "").trim();
      if (cat) set.add(cat);
    }
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const cat = (p.category || p.salesCategory || "").trim();
      if (categoryFilter !== "ALL" && cat !== categoryFilter) return false;
      if (currencyFilter !== "ALL" && p.costCurrency !== currencyFilter)
        return false;
      if (!q) return true;
      return [p.name, p.spec, p.supplier, cat].join(" ").toLowerCase().includes(q);
    });
  }, [products, query, categoryFilter, currencyFilter]);

  // Add form state
  const [name, setName] = useState("");
  const [spec, setSpec] = useState("");
  const [supplier, setSupplier] = useState("");
  const [category, setCategory] = useState("");
  const [costAmount, setCostAmount] = useState("0");
  const [costCurrency, setCostCurrency] = useState("CNY");
  const [priceMYR, setPriceMYR] = useState("0");
  const [isRing, setIsRing] = useState(false);
  const [ringOtherSize, setRingOtherSize] = useState(true);
  const [newProductFile, setNewProductFile] = useState<File | null>(null);
  const [newProductPreview, setNewProductPreview] = useState<string | null>(
    null
  );

  // Compound Edit modal state
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editSpec, setEditSpec] = useState("");
  const [editSupplier, setEditSupplier] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editCostCurrency, setEditCostCurrency] = useState("CNY");
  const [editCostAmount, setEditCostAmount] = useState("0");
  const [editPriceMYR, setEditPriceMYR] = useState("0");
  const [editIsRing, setEditIsRing] = useState(false);
  const [editRingOtherSize, setEditRingOtherSize] = useState(true);
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editPreview, setEditPreview] = useState<string | null>(null);

  const [cropTarget, setCropTarget] = useState<{
    file: File;
    mode: "create" | "edit";
  } | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  function openEditModal(p: ProductRow) {
    setEditing(p);
    setEditName(p.name);
    setEditSpec(p.spec);
    setEditSupplier(p.supplier);
    setEditCategory(p.category || p.salesCategory);
    setEditCostCurrency(p.costCurrency || "CNY");
    setEditCostAmount((p.costCents / 100).toFixed(2));
    setEditPriceMYR((p.priceCents / 100).toFixed(2));
    setEditIsRing(Boolean(p.ringSizes));
    setEditRingOtherSize(p.ringOtherSize);
    setEditFile(null);
    if (editPreview) URL.revokeObjectURL(editPreview);
    setEditPreview(null);
    setPhotoError(null);
  }

  async function uploadCroppedPhoto(file: File, existingProductId?: string) {
    const fd = new FormData();
    fd.append("file", file);
    if (existingProductId) {
      fd.append("productId", existingProductId);
    }
    const res = await fetch("/api/admin/products/photo", {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to upload product photo.");
    }
    return data.key as string;
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setPhotoError(null);
    startTransition(async () => {
      try {
        let photoKey: string | null | undefined = undefined;
        if (newProductFile) {
          photoKey = await uploadCroppedPhoto(newProductFile);
        }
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
          photoKey,
        });
        setName("");
        setSpec("");
        setSupplier("");
        setCostAmount("0");
        setPriceMYR("0");
        setNewProductFile(null);
        if (newProductPreview) URL.revokeObjectURL(newProductPreview);
        setNewProductPreview(null);
        setAddOpen(false);
        router.refresh();
      } catch (err) {
        setPhotoError(
          err instanceof Error ? err.message : "Failed to save product."
        );
      }
    });
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setPhotoError(null);
    startTransition(async () => {
      try {
        let photoKey = editing.photoKey;
        if (editFile) {
          photoKey = await uploadCroppedPhoto(editFile, editing.id);
        }
        await upsertProductAction({
          id: editing.id,
          name: editName,
          spec: editSpec,
          supplier: editSupplier,
          category: editCategory,
          salesCategory: editCategory,
          costAmount: editCostAmount,
          costCurrency: editCostCurrency,
          priceMYR: editPriceMYR,
          active: editing.active,
          isRing: editIsRing,
          ringOtherSize: editRingOtherSize,
          photoKey,
        });
        setEditing(null);
        if (editPreview) URL.revokeObjectURL(editPreview);
        setEditPreview(null);
        router.refresh();
      } catch (err) {
        setPhotoError(
          err instanceof Error ? err.message : "Failed to update product."
        );
      }
    });
  }

  function handleDelete(p: ProductRow) {
    if (!window.confirm(`${t.products.deleteConfirm}\n${p.name} · ${p.spec}`)) {
      return;
    }
    startTransition(async () => {
      await deleteProductAction(p.id);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Page Title + Inline + Add Button */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {t.products.title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{t.products.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen((v) => !v)}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          <Plus className="h-4 w-4" />
          {addOpen ? t.orders.closeForm : t.products.addBtn}
        </button>
      </div>

      {/* Floating Add Product Modal / Bottom-Sheet */}
      {addOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
          <div
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[1px]"
            onClick={() => setAddOpen(false)}
          />
          <form
            onSubmit={handleCreate}
            className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900">
                {t.products.addTitle}
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">

        <div className="flex items-center gap-4 sm:col-span-2">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 sm:h-20 sm:w-20">
            {newProductPreview ? (
              <img
                src={newProductPreview}
                alt="1:1 product preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <Gem className="h-6 w-6 text-zinc-300" />
            )}
          </div>
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
              <Camera className="h-3.5 w-3.5" />
              {newProductPreview ? t.products.changeCrop : t.products.uploadCrop}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) setCropTarget({ file, mode: "create" });
                }}
              />
            </label>
            <p className="mt-1 text-[11px] text-zinc-500">
              {t.products.cropHint}
            </p>
          </div>
        </div>

        {photoError && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 sm:col-span-2">
            {photoError}
          </p>
        )}

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700">
            {t.products.fields.nameLabel}
          </span>
          <input
            required
            placeholder={t.products.fields.namePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700">
            {t.products.fields.specLabel}
          </span>
          <input
            required
            placeholder={t.products.fields.specPlaceholder}
            value={spec}
            onChange={(e) => setSpec(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700">
            {t.products.fields.supplierLabel}
          </span>
          <input
            placeholder={t.products.fields.supplierPlaceholder}
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700">
            {t.products.fields.categoryLabel}
          </span>
          <input
            placeholder={t.products.fields.categoryPlaceholder}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
          />
        </label>
        <div className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700">
            {t.products.fields.costLabel}
          </span>
          <div className="flex gap-2">
            <select
              value={costCurrency}
              onChange={(e) => setCostCurrency(e.target.value)}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-medium"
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
              placeholder={t.products.fields.costPlaceholder}
              value={costAmount}
              onChange={(e) => setCostAmount(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700">
            {t.products.fields.priceLabel}
          </span>
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder={t.products.fields.pricePlaceholder}
            value={priceMYR}
            onChange={(e) => setPriceMYR(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
          />
        </label>

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={isRing}
              onChange={(e) => setIsRing(e.target.checked)}
            />
            {t.products.fields.ringSizes}
          </label>
          {isRing && (
            <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={ringOtherSize}
                onChange={(e) => setRingOtherSize(e.target.checked)}
              />
              {t.products.fields.ringCustom}
            </label>
          )}
        </div>

              <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  {t.products.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {isPending ? t.products.saving : t.products.addBtn}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Top Search & Workflow Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:grid-cols-3 sm:p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.products.searchPlaceholder}
            className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-zinc-900"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label={t.products.allCategories}
          className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700"
        >
          <option value="ALL">{t.products.allCategories}</option>
          {distinctCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={currencyFilter}
          onChange={(e) => setCurrencyFilter(e.target.value)}
          aria-label={t.products.allCurrencies}
          className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700"
        >
          <option value="ALL">{t.products.allCurrencies}</option>
          {COST_CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c === "CNY" ? "RMB (CNY)" : c}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile-First Product Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
            {t.products.empty}
          </div>
        ) : (
          filteredProducts.map((p) => (
            <article
              key={p.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
                  {p.photoKey ? (
                    <img
                      src={`/api/admin/products/photo?key=${encodeURIComponent(p.photoKey)}`}
                      alt={p.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Gem className="h-5 w-5 text-zinc-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-zinc-900">
                    {p.name}
                  </p>
                  <p className="truncate text-xs text-zinc-500">
                    {p.spec}
                    {p.category ? ` · ${p.category}` : ""}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <span className="font-semibold text-zinc-900">
                      {formatMYR(p.priceCents)}
                    </span>
                    <span className="text-zinc-400">
                      ({formatCost(p.costCents, p.costCurrency)})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEditModal(p)}
                  aria-label={`Edit ${p.name}`}
                  className="rounded-xl p-2.5 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  aria-label={`Delete ${p.name}`}
                  className="rounded-xl p-2.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3">{t.products.colPhoto}</th>
                <th className="px-4 py-3">{t.products.colProduct}</th>
                <th className="px-4 py-3">{t.products.colCategory}</th>
                <th className="px-4 py-3">{t.products.colSupplier}</th>
                <th className="px-4 py-3">{t.products.colCost}</th>
                <th className="px-4 py-3">{t.products.colRetail}</th>
                <th className="px-4 py-3 text-right">
                  {t.products.colActions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-zinc-500"
                  >
                    {t.products.empty}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-50/60">
                    <td className="px-4 py-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                        {p.photoKey ? (
                          <img
                            src={`/api/admin/products/photo?key=${encodeURIComponent(p.photoKey)}`}
                            alt={p.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Gem className="h-4 w-4 text-zinc-300" />
                        )}
                      </div>
                    </td>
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
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          aria-label={`Edit ${p.name}`}
                          className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          aria-label={`Delete ${p.name}`}
                          className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Compound Edit Product Modal (All Fields + 1:1 Photo Crop) */}
      {editing && (
        <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
          <div
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[1px]"
            onClick={() => setEditing(null)}
          />
          <form
            onSubmit={handleSaveEdit}
            className="relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-900">
                {t.products.editTitle}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* 1:1 Image inside Edit Modal */}
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
                  {editPreview ? (
                    <img
                      src={editPreview}
                      alt="1:1 preview"
                      className="h-full w-full object-cover"
                    />
                  ) : editing.photoKey ? (
                    <img
                      src={`/api/admin/products/photo?key=${encodeURIComponent(editing.photoKey)}`}
                      alt={editing.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Gem className="h-6 w-6 text-zinc-300" />
                  )}
                </div>
                <div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                    <Camera className="h-3.5 w-3.5" />
                    {editing.photoKey || editPreview
                      ? t.products.changeCrop
                      : t.products.uploadCrop}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) setCropTarget({ file, mode: "edit" });
                      }}
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {t.products.cropHint}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    {t.products.fields.nameLabel}
                  </span>
                  <input
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder={t.products.fields.namePlaceholder}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    {t.products.fields.specLabel}
                  </span>
                  <input
                    required
                    value={editSpec}
                    onChange={(e) => setEditSpec(e.target.value)}
                    placeholder={t.products.fields.specPlaceholder}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    {t.products.fields.supplierLabel}
                  </span>
                  <input
                    value={editSupplier}
                    onChange={(e) => setEditSupplier(e.target.value)}
                    placeholder={t.products.fields.supplierPlaceholder}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    {t.products.fields.categoryLabel}
                  </span>
                  <input
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    placeholder={t.products.fields.categoryPlaceholder}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                  />
                </label>
                <div className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    {t.products.fields.costLabel}
                  </span>
                  <div className="flex gap-2">
                    <select
                      value={editCostCurrency}
                      onChange={(e) => setEditCostCurrency(e.target.value)}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-medium"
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
                      placeholder={t.products.fields.costPlaceholder}
                      value={editCostAmount}
                      onChange={(e) => setEditCostAmount(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    {t.products.fields.priceLabel}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editPriceMYR}
                    onChange={(e) => setEditPriceMYR(e.target.value)}
                    placeholder={t.products.fields.pricePlaceholder}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
                  <input
                    type="checkbox"
                    checked={editIsRing}
                    onChange={(e) => setEditIsRing(e.target.checked)}
                  />
                  {t.products.fields.ringSizes}
                </label>
                {editIsRing && (
                  <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
                    <input
                      type="checkbox"
                      checked={editRingOtherSize}
                      onChange={(e) => setEditRingOtherSize(e.target.checked)}
                    />
                    {t.products.fields.ringCustom}
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  {t.products.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {isPending ? t.products.saving : t.products.saveChanges}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {cropTarget && (
        <SquareImageCropper
          file={cropTarget.file}
          onCancel={() => setCropTarget(null)}
          onCropped={(croppedFile, previewUrl) => {
            const mode = cropTarget.mode;
            setCropTarget(null);
            setPhotoError(null);
            if (mode === "edit") {
              if (editPreview) URL.revokeObjectURL(editPreview);
              setEditFile(croppedFile);
              setEditPreview(previewUrl);
            } else {
              if (newProductPreview) URL.revokeObjectURL(newProductPreview);
              setNewProductFile(croppedFile);
              setNewProductPreview(previewUrl);
            }
          }}
        />
      )}
    </div>
  );
}
