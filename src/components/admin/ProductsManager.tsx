"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Gem, Plus } from "lucide-react";
import { upsertProductAction } from "@/app/admin/actions";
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
  const [name, setName] = useState("");
  const [spec, setSpec] = useState("");
  const [supplier, setSupplier] = useState("");
  const [category, setCategory] = useState("");
  const [costAmount, setCostAmount] = useState("0");
  const [costCurrency, setCostCurrency] = useState("CNY");
  const [priceMYR, setPriceMYR] = useState("0");
  const [isRing, setIsRing] = useState(false);
  const [ringOtherSize, setRingOtherSize] = useState(true);

  const [cropTarget, setCropTarget] = useState<{
    file: File;
    existingProductId?: string;
  } | null>(null);
  const [newProductFile, setNewProductFile] = useState<File | null>(null);
  const [newProductPreview, setNewProductPreview] = useState<string | null>(
    null
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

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

  function handleSubmit(e: React.FormEvent) {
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
        router.refresh();
      } catch (err) {
        setPhotoError(
          err instanceof Error ? err.message : "Failed to save product."
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:grid-cols-3"
      >
        <h2 className="text-sm font-semibold text-zinc-900 sm:col-span-3">
          {t.products.addTitle}
        </h2>

        {/* 1:1 Photo Picker */}
        <div className="flex items-center gap-4 sm:col-span-3">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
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
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
              <Camera className="h-3.5 w-3.5" />
              {newProductPreview ? t.products.changeCrop : t.products.uploadCrop}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) setCropTarget({ file });
                }}
              />
            </label>
            <p className="mt-1 text-[11px] text-zinc-500">
              {t.products.cropHint}
            </p>
          </div>
        </div>

        {photoError && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 sm:col-span-3">
            {photoError}
          </p>
        )}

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
                <th className="px-4 py-3">{t.products.colPhoto}</th>
                <th className="px-4 py-3">{t.products.colProduct}</th>
                <th className="px-4 py-3">{t.products.colCategory}</th>
                <th className="px-4 py-3">{t.products.colSupplier}</th>
                <th className="px-4 py-3">{t.products.colCost}</th>
                <th className="px-4 py-3">{t.products.colRetail}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {products.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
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
                      <div className="flex items-center gap-2">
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
                        <label className="cursor-pointer rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50">
                          {uploadingId === p.id
                            ? "..."
                            : p.photoKey
                              ? "Edit"
                              : "Add"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) {
                                setCropTarget({ file, existingProductId: p.id });
                              }
                            }}
                          />
                        </label>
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
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {cropTarget && (
        <SquareImageCropper
          file={cropTarget.file}
          onCancel={() => setCropTarget(null)}
          onCropped={async (croppedFile, previewUrl) => {
            const targetId = cropTarget.existingProductId;
            setCropTarget(null);
            setPhotoError(null);

            if (targetId) {
              setUploadingId(targetId);
              try {
                await uploadCroppedPhoto(croppedFile, targetId);
                URL.revokeObjectURL(previewUrl);
                router.refresh();
              } catch (err) {
                setPhotoError(
                  err instanceof Error
                    ? err.message
                    : "Failed to upload cropped photo."
                );
              } finally {
                setUploadingId(null);
              }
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
