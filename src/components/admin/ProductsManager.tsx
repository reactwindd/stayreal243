"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  ChevronDown,
  Eye,
  Gem,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  createProductWithVariantsAction,
  deleteProductAction,
  deleteProductGroupAction,
  updateProductGroupMetaAction,
  upsertProductAction,
} from "@/app/admin/actions";
import { COST_CURRENCIES, formatCost, formatMYR } from "@/lib/format";
import {
  hapticError,
  hapticSuccess,
  hapticTap,
  hapticWarning,
} from "@/lib/haptics";
import { FloatingSheet } from "./FloatingSheet";
import { ImageLightbox } from "./ImageLightbox";
import { useLocale } from "./LocaleProvider";
import { MotionButton } from "./MotionButton";
import { SizeOptionsEditor } from "./SizeOptionsEditor";
import { SquareImageCropper } from "./SquareImageCropper";

interface ProductRow {
  id: string;
  name: string;
  spec: string;
  productType: string;
  caratSize: string;
  supplier: string;
  category: string;
  salesCategory: string;
  productNotes: string;
  specNotes: string;
  costCents: number;
  costCurrency: string;
  priceCents: number;
  active: boolean;
  ringSizes: string[] | null;
  ringOtherSize: boolean;
  coverPhotoKey: string | null;
  coverPhotoKeys: string[] | null;
  photoKey: string | null;
}

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
}

interface ProductPhotoItem {
  uid: string;
  key?: string;
  file?: File;
  preview: string;
}

interface ProductGroup {
  name: string;
  category: string;
  productType: "STANDARD" | "RING";
  productNotes: string;
  coverPhotoKey: string | null;
  coverPhotoKeys: string[];
  standalone: ProductRow | null;
  variants: ProductRow[];
}

interface VariantDraft {
  uid: string;
  spec: string;
  caratSize: string;
  supplier: string;
  costCurrency: string;
  costAmount: string;
  priceMYR: string;
  specNotes: string;
  sizeOptions: string[];
  allowOtherSize: boolean;
  active: boolean;
  photoOpen: boolean;
  file: File | null;
  preview: string | null;
}

function emptyVariantDraft(): VariantDraft {
  return {
    uid: crypto.randomUUID(),
    spec: "",
    caratSize: "",
    supplier: "",
    costCurrency: "CNY",
    costAmount: "0",
    priceMYR: "0",
    specNotes: "",
    sizeOptions: [],
    allowOtherSize: false,
    active: true,
    photoOpen: false,
    file: null,
    preview: null,
  };
}

function detectRingType(categoryName: string): "STANDARD" | "RING" {
  return /ring|戒/i.test(categoryName) ? "RING" : "STANDARD";
}

function resolveGroupGallery(p: ProductRow): string[] {
  const arr = (p.coverPhotoKeys ?? []).filter(Boolean);
  if (arr.length > 0) return arr;
  return p.coverPhotoKey ? [p.coverPhotoKey] : [];
}

function ProductGalleryEditor({
  items,
  label,
  addLabel,
  onPickFiles,
  onRemove,
}: {
  items: ProductPhotoItem[];
  label: string;
  addLabel: string;
  onPickFiles: (files: File[]) => void;
  onRemove: (uid: string) => void;
}) {
  return (
    <div className="space-y-2">
      <span className="block text-xs font-medium text-zinc-700">{label}</span>
      <div className="flex flex-wrap items-center gap-2.5">
        {items.map((item, idx) => (
          <div
            key={item.uid}
            className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 sm:h-20 sm:w-20"
          >
            <img
              src={item.preview}
              alt={`Product photo ${idx + 1}`}
              className="h-full w-full object-cover"
            />
            {idx === 0 && (
              <span className="absolute bottom-1 left-1 rounded bg-zinc-900/80 px-1 py-0.5 text-[9px] font-semibold text-white">
                #1
              </span>
            )}
            <button
              type="button"
              onClick={() => onRemove(item.uid)}
              aria-label={`Remove photo ${idx + 1}`}
              className="absolute right-1 top-1 rounded-full bg-zinc-950/75 p-0.5 text-white hover:bg-rose-600"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        <label className="flex h-16 w-20 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 px-2 text-center text-[11px] font-medium text-zinc-600 hover:border-zinc-400 hover:bg-zinc-100 sm:h-20 sm:w-24">
          <Camera className="h-4 w-4 text-zinc-500" />
          <span className="leading-tight">{addLabel}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (files.length > 0) onPickFiles(files);
            }}
          />
        </label>
      </div>
    </div>
  );
}

function ProductTypeToggle({
  value,
  onChange,
  label,
  standardLabel,
  ringLabel,
}: {
  value: "STANDARD" | "RING";
  onChange: (next: "STANDARD" | "RING") => void;
  label: string;
  standardLabel: string;
  ringLabel: string;
}) {
  return (
    <div className="block">
      <span className="mb-1 block text-xs font-medium text-zinc-700">
        {label}
      </span>
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100/80 p-1">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onChange("STANDARD");
          }}
          className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
            value === "STANDARD"
              ? "bg-white text-zinc-900 shadow-sm"
              : "text-zinc-600 hover:text-zinc-900"
          }`}
        >
          {standardLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onChange("RING");
          }}
          className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
            value === "RING"
              ? "bg-white text-zinc-900 shadow-sm"
              : "text-zinc-600 hover:text-zinc-900"
          }`}
        >
          {ringLabel}
        </button>
      </div>
    </div>
  );
}

function CategorySelectField({
  value,
  onChange,
  categories,
  label,
  selectPrompt,
  manageLabel,
  emptyHint,
}: {
  value: string;
  onChange: (next: string) => void;
  categories: CategoryRow[];
  label: string;
  selectPrompt: string;
  manageLabel: string;
  emptyHint: string;
}) {
  const hasCurrent =
    !value || categories.some((cat) => cat.name === value);

  return (
    <div className="block">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-700">{label}</span>
        <Link
          href="/admin/categories"
          className="text-[11px] font-medium text-zinc-600 underline-offset-2 hover:text-zinc-900 hover:underline"
        >
          {manageLabel}
        </Link>
      </div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900"
      >
        <option value="">{selectPrompt}</option>
        {!hasCurrent && (
          <option value={value}>{value}</option>
        )}
        {categories.map((cat) => (
          <option key={cat.id} value={cat.name}>
            {cat.name}
          </option>
        ))}
      </select>
      {categories.length === 0 && (
        <p className="mt-1 text-[11px] text-amber-700">{emptyHint}</p>
      )}
    </div>
  );
}

export function ProductsManager({
  products,
  categories,
}: {
  products: ProductRow[];
  categories: CategoryRow[];
}) {
  const router = useRouter();
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();

  // Search & workflow filter state
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [currencyFilter, setCurrencyFilter] = useState("ALL");

  // 1. Create New Product (0-variant standalone or 1..N variants) Modal
  const [createProductOpen, setCreateProductOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newProductType, setNewProductType] = useState<"STANDARD" | "RING">(
    "STANDARD"
  );
  const [newProductNotes, setNewProductNotes] = useState("");
  const [newGallery, setNewGallery] = useState<ProductPhotoItem[]>([]);
  const [createHasVariants, setCreateHasVariants] = useState(false);
  const [newStandalone, setNewStandalone] = useState<VariantDraft>(
    emptyVariantDraft()
  );
  const [newVariants, setNewVariants] = useState<VariantDraft[]>([
    emptyVariantDraft(),
  ]);

  // 2. Add Single Variant under an Existing Product Modal
  const [addVariantTarget, setAddVariantTarget] = useState<ProductGroup | null>(
    null
  );
  const [promoteStandaloneSpec, setPromoteStandaloneSpec] = useState("");
  const [singleVariant, setSingleVariant] = useState<VariantDraft>(
    emptyVariantDraft()
  );

  // 3. Edit Existing Product Metadata (+ standalone fields when 0 variants)
  const [editingGroup, setEditingGroup] = useState<ProductGroup | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupCategory, setGroupCategory] = useState("");
  const [editProductType, setEditProductType] = useState<"STANDARD" | "RING">(
    "STANDARD"
  );
  const [groupNotes, setGroupNotes] = useState("");
  const [editGallery, setEditGallery] = useState<ProductPhotoItem[]>([]);
  const [editStandaloneCarat, setEditStandaloneCarat] = useState("");
  const [editStandaloneSupplier, setEditStandaloneSupplier] = useState("");
  const [editStandaloneCurrency, setEditStandaloneCurrency] = useState("CNY");
  const [editStandaloneCost, setEditStandaloneCost] = useState("0");
  const [editStandalonePrice, setEditStandalonePrice] = useState("0");
  const [editStandaloneSizes, setEditStandaloneSizes] = useState<string[]>([]);
  const [editStandaloneAllowOther, setEditStandaloneAllowOther] =
    useState(false);
  const [editStandaloneActive, setEditStandaloneActive] = useState(true);

  // 4. Edit Existing Variant Modal (Spec, Cost, Price, Sizes, Variant Photo, Active)
  const [editingVariant, setEditingVariant] = useState<ProductRow | null>(null);
  const [vSpec, setVSpec] = useState("");
  const [vCaratSize, setVCaratSize] = useState("");
  const [vSupplier, setVSupplier] = useState("");
  const [vCostCurrency, setVCostCurrency] = useState("CNY");
  const [vCostAmount, setVCostAmount] = useState("0");
  const [vPriceMYR, setVPriceMYR] = useState("0");
  const [vSpecNotes, setVSpecNotes] = useState("");
  const [vSizes, setVSizes] = useState<string[]>([]);
  const [vAllowOther, setVAllowOther] = useState(false);
  const [vActive, setVActive] = useState(true);
  const [vPhotoFile, setVPhotoFile] = useState<File | null>(null);
  const [vPhotoPreview, setVPhotoPreview] = useState<string | null>(null);
  const [removeVPhoto, setRemoveVPhoto] = useState(false);

  // 5. Product Summary / Details Modal (tracked by name so it refreshes live)
  const [summaryGroupName, setSummaryGroupName] = useState<string | null>(null);

  // 6. Cropper queue & Lightbox
  const [cropQueue, setCropQueue] = useState<
    Array<{
      file: File;
      purpose:
        | { kind: "new-gallery" }
        | { kind: "edit-gallery" }
        | { kind: "new-variant"; uid: string }
        | { kind: "single-variant" }
        | { kind: "edit-variant" };
    }>
  >([]);
  const cropTarget = cropQueue[0] ?? null;
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [enlargedImage, setEnlargedImage] = useState<{
    src: string;
    images?: string[];
    initialIndex?: number;
    title: string;
    subtitle?: string;
  } | null>(null);

  const distinctCategories = useMemo(() => {
    const set = new Set<string>(categories.map((c) => c.name));
    for (const p of products) {
      const cat = (p.category || p.salesCategory || "").trim();
      if (cat) set.add(cat);
    }
    return Array.from(set).sort();
  }, [products, categories]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const cat = (p.category || p.salesCategory || "").trim();
      if (categoryFilter !== "ALL" && cat !== categoryFilter) return false;
      if (currencyFilter !== "ALL" && p.costCurrency !== currencyFilter)
        return false;
      if (!q) return true;
      return [p.name, p.spec, p.caratSize, p.supplier, cat]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [products, query, categoryFilter, currencyFilter]);

  const groupedProducts = useMemo<ProductGroup[]>(() => {
    const map = new Map<string, ProductGroup>();

    for (const p of filteredProducts) {
      const cat = (p.category || p.salesCategory || "").trim();
      const gallery = resolveGroupGallery(p);
      const pType: "STANDARD" | "RING" =
        p.productType === "RING" || detectRingType(cat) === "RING"
          ? "RING"
          : "STANDARD";
      if (!map.has(p.name)) {
        map.set(p.name, {
          name: p.name,
          category: cat,
          productType: pType,
          productNotes: p.productNotes || "",
          coverPhotoKey: gallery[0] ?? null,
          coverPhotoKeys: gallery,
          standalone: null,
          variants: [],
        });
      }
      const group = map.get(p.name)!;
      if (p.productType === "RING") {
        group.productType = "RING";
      }
      if (group.coverPhotoKeys.length === 0 && gallery.length > 0) {
        group.coverPhotoKeys = gallery;
        group.coverPhotoKey = gallery[0] ?? null;
      }
      if (!group.productNotes && p.productNotes) {
        group.productNotes = p.productNotes;
      }
      if (p.spec.trim() === "") {
        group.standalone = p;
      } else {
        group.variants.push(p);
      }
    }

    return Array.from(map.values());
  }, [filteredProducts]);

  const summaryGroup = useMemo(
    () =>
      summaryGroupName
        ? groupedProducts.find((g) => g.name === summaryGroupName) ?? null
        : null,
    [groupedProducts, summaryGroupName]
  );

  async function uploadCroppedPhoto(
    file: File,
    opts?: { productId?: string; field?: "cover" | "variant" }
  ) {
    const fd = new FormData();
    fd.append("file", file);
    if (opts?.productId) fd.append("productId", opts.productId);
    if (opts?.field) fd.append("field", opts.field);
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

  function revokeBlobPreviews(items: ProductPhotoItem[]) {
    for (const item of items) {
      if (item.file && item.preview.startsWith("blob:")) {
        URL.revokeObjectURL(item.preview);
      }
    }
  }

  function openCreateProductModal() {
    const defaultCat = categories[0]?.name ?? "";
    setNewName("");
    setNewCategory(defaultCat);
    setNewProductType(detectRingType(defaultCat));
    setNewProductNotes("");
    revokeBlobPreviews(newGallery);
    setNewGallery([]);
    setCreateHasVariants(false);
    setNewStandalone(emptyVariantDraft());
    setNewVariants([emptyVariantDraft()]);
    setPhotoError(null);
    setCreateProductOpen(true);
  }

  function openAddVariantModal(group: ProductGroup) {
    setAddVariantTarget(group);
    const hasStandalonePricing =
      group.variants.length === 0 &&
      group.standalone &&
      (group.standalone.costCents > 0 ||
        group.standalone.priceCents > 0 ||
        Boolean(group.standalone.supplier));
    setPromoteStandaloneSpec(hasStandalonePricing ? "Standard" : "");
    setSingleVariant(emptyVariantDraft());
    setPhotoError(null);
  }

  function openEditGroupModal(group: ProductGroup) {
    setEditingGroup(group);
    setGroupName(group.name);
    setGroupCategory(group.category);
    setEditProductType(group.productType);
    setGroupNotes(group.productNotes);
    revokeBlobPreviews(editGallery);
    setEditGallery(
      group.coverPhotoKeys.map((key) => ({
        uid: crypto.randomUUID(),
        key,
        preview: `/api/admin/products/photo?key=${encodeURIComponent(key)}`,
      }))
    );
    if (group.variants.length === 0 && group.standalone) {
      const s = group.standalone;
      setEditStandaloneCarat(s.caratSize || "");
      setEditStandaloneSupplier(s.supplier);
      setEditStandaloneCurrency(s.costCurrency || "CNY");
      setEditStandaloneCost((s.costCents / 100).toFixed(2));
      setEditStandalonePrice((s.priceCents / 100).toFixed(2));
      setEditStandaloneSizes(s.ringSizes ?? []);
      setEditStandaloneAllowOther(s.ringOtherSize);
      setEditStandaloneActive(s.active);
    }
    setPhotoError(null);
  }

  function openEditVariantModal(v: ProductRow) {
    setEditingVariant(v);
    setVSpec(v.spec);
    setVCaratSize(v.caratSize || "");
    setVSupplier(v.supplier);
    setVCostCurrency(v.costCurrency || "CNY");
    setVCostAmount((v.costCents / 100).toFixed(2));
    setVPriceMYR((v.priceCents / 100).toFixed(2));
    setVSpecNotes(v.specNotes || "");
    setVSizes(v.ringSizes ?? []);
    setVAllowOther(v.ringOtherSize);
    setVActive(v.active);
    setVPhotoFile(null);
    setRemoveVPhoto(false);
    if (vPhotoPreview) URL.revokeObjectURL(vPhotoPreview);
    setVPhotoPreview(null);
    setPhotoError(null);
  }

  async function resolveGalleryKeys(items: ProductPhotoItem[]) {
    return Promise.all(
      items.map(async (item) => {
        if (item.file) return uploadCroppedPhoto(item.file);
        return item.key ?? "";
      })
    ).then((keys) => keys.filter(Boolean));
  }

  function handleCreateProductSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPhotoError(null);
    startTransition(async () => {
      try {
        const coverPhotoKeys = await resolveGalleryKeys(newGallery);
        const coverPhotoKey = coverPhotoKeys[0] ?? null;

        if (createHasVariants) {
          const preparedVariants = await Promise.all(
            newVariants.map(async (v) => {
              let photoKey: string | null = null;
              if (v.file) {
                photoKey = await uploadCroppedPhoto(v.file);
              }
              return {
                spec: v.spec,
                caratSize: newProductType === "RING" ? v.caratSize : "",
                supplier: v.supplier,
                costAmount: v.costAmount || "0",
                costCurrency: v.costCurrency,
                priceMYR: v.priceMYR || "0",
                specNotes: v.specNotes,
                photoKey,
                sizeOptions:
                  newProductType === "RING" ? v.sizeOptions : [],
                allowOtherSize:
                  newProductType === "RING" ? v.allowOtherSize : false,
                active: v.active,
              };
            })
          );

          await createProductWithVariantsAction({
            name: newName,
            category: newCategory,
            productType: newProductType,
            productNotes: newProductNotes,
            coverPhotoKey,
            coverPhotoKeys,
            variants: preparedVariants,
          });
        } else {
          await createProductWithVariantsAction({
            name: newName,
            category: newCategory,
            productType: newProductType,
            productNotes: newProductNotes,
            coverPhotoKey,
            coverPhotoKeys,
            variants: [],
            standalone: {
              caratSize:
                newProductType === "RING" ? newStandalone.caratSize : "",
              supplier: newStandalone.supplier,
              costAmount: newStandalone.costAmount || "0",
              costCurrency: newStandalone.costCurrency,
              priceMYR: newStandalone.priceMYR || "0",
              sizeOptions:
                newProductType === "RING" ? newStandalone.sizeOptions : [],
              allowOtherSize:
                newProductType === "RING" ? newStandalone.allowOtherSize : false,
              active: newStandalone.active,
            },
          });
        }

        hapticSuccess();
        setCreateProductOpen(false);
        router.refresh();
      } catch (err) {
        hapticError();
        setPhotoError(
          err instanceof Error ? err.message : "Failed to create product."
        );
      }
    });
  }

  function handleAddSingleVariantSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!addVariantTarget) return;
    setPhotoError(null);
    const isRing = addVariantTarget.productType === "RING";
    startTransition(async () => {
      try {
        let photoKey: string | null = null;
        if (singleVariant.file) {
          photoKey = await uploadCroppedPhoto(singleVariant.file);
        }
        await upsertProductAction({
          name: addVariantTarget.name,
          spec: singleVariant.spec,
          productType: addVariantTarget.productType,
          caratSize: isRing ? singleVariant.caratSize : "",
          supplier: singleVariant.supplier,
          category: addVariantTarget.category,
          salesCategory: addVariantTarget.category,
          costAmount: singleVariant.costAmount || "0",
          costCurrency: singleVariant.costCurrency,
          priceMYR: singleVariant.priceMYR || "0",
          active: singleVariant.active,
          sizeOptions: isRing ? singleVariant.sizeOptions : [],
          allowOtherSize: isRing ? singleVariant.allowOtherSize : false,
          productNotes: addVariantTarget.productNotes,
          specNotes: singleVariant.specNotes,
          coverPhotoKey: addVariantTarget.coverPhotoKey,
          coverPhotoKeys: addVariantTarget.coverPhotoKeys,
          photoKey,
          promoteStandaloneSpec: promoteStandaloneSpec.trim() || undefined,
        });
        hapticSuccess();
        setAddVariantTarget(null);
        router.refresh();
      } catch (err) {
        hapticError();
        setPhotoError(
          err instanceof Error ? err.message : "Failed to add variant."
        );
      }
    });
  }

  function handleSaveGroupMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!editingGroup) return;
    setPhotoError(null);
    startTransition(async () => {
      try {
        const coverPhotoKeys = await resolveGalleryKeys(editGallery);
        const coverPhotoKey = coverPhotoKeys[0] ?? null;
        const standaloneUpdate =
          editingGroup.variants.length === 0 && editingGroup.standalone
            ? {
                id: editingGroup.standalone.id,
                caratSize:
                  editProductType === "RING" ? editStandaloneCarat : "",
                supplier: editStandaloneSupplier,
                costCurrency: editStandaloneCurrency,
                costAmount: editStandaloneCost || "0",
                priceMYR: editStandalonePrice || "0",
                sizeOptions:
                  editProductType === "RING" ? editStandaloneSizes : [],
                allowOtherSize:
                  editProductType === "RING" ? editStandaloneAllowOther : false,
                active: editStandaloneActive,
              }
            : undefined;
        await updateProductGroupMetaAction({
          previousName: editingGroup.name,
          name: groupName,
          category: groupCategory,
          productType: editProductType,
          productNotes: groupNotes,
          coverPhotoKey,
          coverPhotoKeys,
          standalone: standaloneUpdate,
        });
        if (summaryGroupName === editingGroup.name) {
          setSummaryGroupName(groupName.trim());
        }
        hapticSuccess();
        setEditingGroup(null);
        router.refresh();
      } catch (err) {
        hapticError();
        setPhotoError(
          err instanceof Error ? err.message : "Failed to update product."
        );
      }
    });
  }

  function handleSaveVariantEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingVariant) return;
    setPhotoError(null);
    const isRing =
      editingVariant.productType === "RING" ||
      detectRingType(editingVariant.category) === "RING";
    startTransition(async () => {
      try {
        let photoKey: string | null = removeVPhoto
          ? null
          : editingVariant.photoKey;
        if (vPhotoFile) {
          photoKey = await uploadCroppedPhoto(vPhotoFile, {
            productId: editingVariant.id,
            field: "variant",
          });
        }
        await upsertProductAction({
          id: editingVariant.id,
          name: editingVariant.name,
          spec: vSpec,
          productType: isRing ? "RING" : "STANDARD",
          caratSize: isRing ? vCaratSize : "",
          supplier: vSupplier,
          category: editingVariant.category,
          salesCategory: editingVariant.salesCategory || editingVariant.category,
          costAmount: vCostAmount || "0",
          costCurrency: vCostCurrency,
          priceMYR: vPriceMYR || "0",
          active: vActive,
          sizeOptions: isRing ? vSizes : [],
          allowOtherSize: isRing ? vAllowOther : false,
          specNotes: vSpecNotes,
          photoKey,
        });
        hapticSuccess();
        setEditingVariant(null);
        router.refresh();
      } catch (err) {
        hapticError();
        setPhotoError(
          err instanceof Error ? err.message : "Failed to update variant."
        );
      }
    });
  }

  function handleDeleteVariant(v: ProductRow) {
    if (!window.confirm(`${t.products.deleteConfirm}\n${v.name} · ${v.spec}`)) {
      return;
    }
    startTransition(async () => {
      await deleteProductAction(v.id);
      hapticWarning();
      router.refresh();
    });
  }

  function handleDeleteProductGroup(group: ProductGroup) {
    if (!window.confirm(`${t.products.deleteGroupConfirm}\n${group.name}`)) {
      return;
    }
    startTransition(async () => {
      await deleteProductGroupAction(group.name);
      hapticWarning();
      if (editingGroup?.name === group.name) setEditingGroup(null);
      if (summaryGroupName === group.name) setSummaryGroupName(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Page Title + Inline + Add Product */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          {t.products.title}
        </h1>
        <MotionButton
          type="button"
          variant="primary"
          onClick={openCreateProductModal}
          className="shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {t.products.addBtn}
        </MotionButton>
      </div>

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

      {/* Products List (variants shown in View Details modal) */}
      <div className="space-y-3">
        {groupedProducts.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
            {t.products.empty}
          </div>
        ) : (
          groupedProducts.map((group) => {
            const prices = group.variants.map((v) => v.priceCents);
            const minPrice =
              prices.length > 0
                ? Math.min(...prices)
                : group.standalone?.priceCents ?? 0;
            const maxPrice =
              prices.length > 0
                ? Math.max(...prices)
                : group.standalone?.priceCents ?? 0;
            const priceText =
              group.variants.length === 0 && minPrice === 0
                ? t.products.unpriced
                : minPrice === maxPrice
                  ? formatMYR(minPrice)
                  : `${formatMYR(minPrice)} – ${formatMYR(maxPrice)}`;

            return (
              <article
                key={group.name}
                className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm"
              >
                <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
                      {group.coverPhotoKey ? (
                        <button
                          type="button"
                          onClick={() => {
                            hapticTap();
                            const imgs = group.coverPhotoKeys.map(
                              (k) =>
                                `/api/admin/products/photo?key=${encodeURIComponent(k)}`
                            );
                            setEnlargedImage({
                              src: imgs[0],
                              images: imgs,
                              initialIndex: 0,
                              title: group.name,
                              subtitle: group.category || undefined,
                            });
                          }}
                          aria-label={`Enlarge ${group.name} photo`}
                          className="h-full w-full cursor-zoom-in transition hover:opacity-90 active:scale-95"
                        >
                          <img
                            src={`/api/admin/products/photo?key=${encodeURIComponent(group.coverPhotoKey)}`}
                            alt={group.name}
                            className="h-full w-full object-cover"
                          />
                          {group.coverPhotoKeys.length > 1 && (
                            <span className="absolute bottom-0.5 right-0.5 rounded bg-zinc-950/75 px-1 text-[9px] font-semibold text-white">
                              +{group.coverPhotoKeys.length - 1}
                            </span>
                          )}
                        </button>
                      ) : (
                        <Gem className="h-5 w-5 text-zinc-300" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-base font-semibold text-zinc-900">
                          {group.name}
                        </h3>
                        {group.variants.length === 0 &&
                          group.standalone &&
                          !group.standalone.active && (
                            <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
                              Off
                            </span>
                          )}
                      </div>
                      <p className="truncate text-xs text-zinc-500">
                        {group.category || "—"} ·{" "}
                        {group.variants.length === 0
                          ? t.products.noVariantsBadge
                          : `${group.variants.length} ${t.products.variantsCount}`}{" "}
                        · {priceText}
                      </p>
                    </div>
                  </div>

                  {/* Product Actions: View Details, Edit Product, + Variant */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setSummaryGroupName(group.name);
                      }}
                      title={t.products.detailsBtn}
                      aria-label={`${t.products.detailsBtn} ${group.name}`}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">
                        {t.products.detailsBtn}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        openEditGroupModal(group);
                      }}
                      title={t.products.editProductBtn}
                      aria-label={`${t.products.editProductBtn} ${group.name}`}
                      className="rounded-xl border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        openAddVariantModal(group);
                      }}
                      title={t.products.addVariant}
                      aria-label={`${t.products.addVariant} ${group.name}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white hover:bg-zinc-800"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* 1. Create Product + 1..N Variants Modal */}
      <FloatingSheet
        open={createProductOpen}
        onClose={() => setCreateProductOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form
          onSubmit={handleCreateProductSubmit}
          className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900">
              {t.products.addTitle}
            </h2>
            <button
              type="button"
              onClick={() => setCreateProductOpen(false)}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4">
            {/* Multiple Product Photos */}
            <ProductGalleryEditor
              items={newGallery}
              label={t.products.productPhotosLabel}
              addLabel={t.products.addPhotoBtn}
              onPickFiles={(files) =>
                setCropQueue((prev) => [
                  ...prev,
                  ...files.map((file) => ({
                    file,
                    purpose: { kind: "new-gallery" as const },
                  })),
                ])
              }
              onRemove={(uid) =>
                setNewGallery((prev) => {
                  const target = prev.find((p) => p.uid === uid);
                  if (target?.file && target.preview.startsWith("blob:")) {
                    URL.revokeObjectURL(target.preview);
                  }
                  return prev.filter((p) => p.uid !== uid);
                })
              }
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.fields.nameLabel}
                </span>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t.products.fields.namePlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
              <CategorySelectField
                value={newCategory}
                onChange={(nextCat) => {
                  setNewCategory(nextCat);
                  setNewProductType(detectRingType(nextCat));
                }}
                categories={categories}
                label={t.products.fields.categoryLabel}
                selectPrompt={t.products.selectCategory}
                manageLabel={t.products.manageCategories}
                emptyHint={t.products.noCategoriesHint}
              />
              <div className="sm:col-span-2">
                <ProductTypeToggle
                  value={newProductType}
                  onChange={setNewProductType}
                  label={t.products.productTypeLabel}
                  standardLabel={t.products.typeStandard}
                  ringLabel={t.products.typeRing}
                />
              </div>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.productNotesLabel}
                </span>
                <input
                  value={newProductNotes}
                  onChange={(e) => setNewProductNotes(e.target.value)}
                  placeholder={t.products.productNotesPlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>

            {/* 0-Variant Standalone vs Multi-Variant Switcher */}
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200 bg-zinc-100/80 p-1">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setCreateHasVariants(false);
                }}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  !createHasVariants
                    ? "bg-white text-zinc-900 shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {t.products.modeSingleProduct}
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setCreateHasVariants(true);
                }}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  createHasVariants
                    ? "bg-white text-zinc-900 shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {t.products.modeWithVariants}
              </button>
            </div>

            {!createHasVariants ? (
              <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/60 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {newProductType === "RING" && (
                    <label className="block sm:col-span-2">
                      <span className="mb-1 block text-xs font-medium text-zinc-700">
                        {t.products.caratLabel}
                      </span>
                      <input
                        value={newStandalone.caratSize}
                        onChange={(e) =>
                          setNewStandalone((p) => ({
                            ...p,
                            caratSize: e.target.value,
                          }))
                        }
                        placeholder={t.products.caratPlaceholder}
                        className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
                      />
                    </label>
                  )}

                  <div className="block">
                    <span className="mb-1 block text-xs font-medium text-zinc-700">
                      {t.products.fields.costLabel}
                    </span>
                    <div className="flex gap-2">
                      <select
                        value={newStandalone.costCurrency}
                        onChange={(e) =>
                          setNewStandalone((p) => ({
                            ...p,
                            costCurrency: e.target.value,
                          }))
                        }
                        className="rounded-xl border border-zinc-300 bg-white px-2.5 py-2 text-sm font-medium"
                      >
                        {COST_CURRENCIES.map((c) => (
                          <option key={c} value={c}>
                            {c === "CNY" ? "RMB" : c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={newStandalone.costAmount}
                        onChange={(e) =>
                          setNewStandalone((p) => ({
                            ...p,
                            costAmount: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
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
                      value={newStandalone.priceMYR}
                      onChange={(e) =>
                        setNewStandalone((p) => ({
                          ...p,
                          priceMYR: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-medium text-zinc-700">
                      {t.products.fields.supplierLabel}
                    </span>
                    <input
                      value={newStandalone.supplier}
                      onChange={(e) =>
                        setNewStandalone((p) => ({
                          ...p,
                          supplier: e.target.value,
                        }))
                      }
                      placeholder={t.products.fields.supplierPlaceholder}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                {newProductType === "RING" && (
                  <SizeOptionsEditor
                    sizes={newStandalone.sizeOptions}
                    allowOther={newStandalone.allowOtherSize}
                    onChangeSizes={(next) =>
                      setNewStandalone((p) => ({ ...p, sizeOptions: next }))
                    }
                    onChangeAllowOther={(next) =>
                      setNewStandalone((p) => ({ ...p, allowOtherSize: next }))
                    }
                  />
                )}

                <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
                  <input
                    type="checkbox"
                    checked={newStandalone.active}
                    onChange={(e) =>
                      setNewStandalone((p) => ({
                        ...p,
                        active: e.target.checked,
                      }))
                    }
                  />
                  {t.products.activeForOrders}
                </label>
              </div>
            ) : (
              /* Variants List under the Product */
              <div className="space-y-3">
                {newVariants.map((variant, index) => (
                  <div
                    key={variant.uid}
                    className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/60 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wide text-zinc-700">
                        {t.products.variantHeading} {index + 1}
                      </span>
                      {newVariants.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNewVariants((prev) =>
                              prev.filter((item) => item.uid !== variant.uid)
                            )
                          }
                          className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {newProductType === "RING" && (
                        <label className="block">
                          <span className="mb-1 block text-xs font-medium text-zinc-700">
                            {t.products.caratLabel}
                          </span>
                          <input
                            required={!variant.spec.trim()}
                            value={variant.caratSize}
                            onChange={(e) =>
                              setNewVariants((prev) =>
                                prev.map((item) =>
                                  item.uid === variant.uid
                                    ? { ...item, caratSize: e.target.value }
                                    : item
                                )
                              )
                            }
                            placeholder={t.products.caratPlaceholder}
                            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
                          />
                        </label>
                      )}

                      <label
                        className={`block ${
                          newProductType === "RING" ? "" : "sm:col-span-2"
                        }`}
                      >
                        <span className="mb-1 block text-xs font-medium text-zinc-700">
                          {t.products.fields.specLabel}
                        </span>
                        <input
                          required={newProductType !== "RING" || !variant.caratSize.trim()}
                          value={variant.spec}
                          onChange={(e) =>
                            setNewVariants((prev) =>
                              prev.map((item) =>
                                item.uid === variant.uid
                                  ? { ...item, spec: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={t.products.fields.specPlaceholder}
                          className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
                        />
                      </label>

                      <div className="block">
                        <span className="mb-1 block text-xs font-medium text-zinc-700">
                          {t.products.fields.costLabel}
                        </span>
                        <div className="flex gap-2">
                          <select
                            value={variant.costCurrency}
                            onChange={(e) =>
                              setNewVariants((prev) =>
                                prev.map((item) =>
                                  item.uid === variant.uid
                                    ? { ...item, costCurrency: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="rounded-xl border border-zinc-300 bg-white px-2.5 py-2 text-sm font-medium"
                          >
                            {COST_CURRENCIES.map((c) => (
                              <option key={c} value={c}>
                                {c === "CNY" ? "RMB" : c}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={variant.costAmount}
                            onChange={(e) =>
                              setNewVariants((prev) =>
                                prev.map((item) =>
                                  item.uid === variant.uid
                                    ? { ...item, costAmount: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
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
                          value={variant.priceMYR}
                          onChange={(e) =>
                            setNewVariants((prev) =>
                              prev.map((item) =>
                                item.uid === variant.uid
                                  ? { ...item, priceMYR: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-xs font-medium text-zinc-700">
                          {t.products.fields.supplierLabel}
                        </span>
                        <input
                          value={variant.supplier}
                          onChange={(e) =>
                            setNewVariants((prev) =>
                              prev.map((item) =>
                                item.uid === variant.uid
                                  ? { ...item, supplier: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={t.products.fields.supplierPlaceholder}
                          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-xs font-medium text-zinc-700">
                          {t.products.specNotesLabel}
                        </span>
                        <input
                          value={variant.specNotes}
                          onChange={(e) =>
                            setNewVariants((prev) =>
                              prev.map((item) =>
                                item.uid === variant.uid
                                  ? { ...item, specNotes: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={t.products.specNotesPlaceholder}
                          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                    </div>

                    {newProductType === "RING" && (
                      <SizeOptionsEditor
                        sizes={variant.sizeOptions}
                        allowOther={variant.allowOtherSize}
                        onChangeSizes={(next) =>
                          setNewVariants((prev) =>
                            prev.map((item) =>
                              item.uid === variant.uid
                                ? { ...item, sizeOptions: next }
                                : item
                            )
                          )
                        }
                        onChangeAllowOther={(next) =>
                          setNewVariants((prev) =>
                            prev.map((item) =>
                              item.uid === variant.uid
                                ? { ...item, allowOtherSize: next }
                                : item
                            )
                          )
                        }
                      />
                    )}

                    {/* Collapsible Per-Variant Photo (1:1, optional, never inherited) */}
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setNewVariants((prev) =>
                            prev.map((item) =>
                              item.uid === variant.uid
                                ? { ...item, photoOpen: !item.photoOpen }
                                : item
                            )
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900"
                      >
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${
                            variant.photoOpen || variant.preview
                              ? "rotate-180"
                              : ""
                          }`}
                        />
                        <span>{t.products.variantPhotoToggle}</span>
                      </button>

                      {(variant.photoOpen || variant.preview) && (
                        <div className="mt-2 flex items-center gap-3">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-white">
                            {variant.preview ? (
                              <img
                                src={variant.preview}
                                alt="Variant preview"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Gem className="h-5 w-5 text-zinc-300" />
                            )}
                          </div>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                            <Camera className="h-3.5 w-3.5" />
                            {variant.preview
                              ? t.products.changeCrop
                              : t.products.uploadCrop}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = "";
                                if (file)
                                  setCropQueue((prev) => [
                                    ...prev,
                                    {
                                      file,
                                      purpose: {
                                        kind: "new-variant",
                                        uid: variant.uid,
                                      },
                                    },
                                  ]);
                              }}
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
                      <input
                        type="checkbox"
                        checked={variant.active}
                        onChange={(e) =>
                          setNewVariants((prev) =>
                            prev.map((item) =>
                              item.uid === variant.uid
                                ? { ...item, active: e.target.checked }
                                : item
                            )
                          )
                        }
                      />
                      {t.products.activeForOrders}
                    </label>
                  </div>
                ))}
              </div>
            )}

            {photoError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {photoError}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              {createHasVariants ? (
                <MotionButton
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    setNewVariants((prev) => [...prev, emptyVariantDraft()])
                  }
                  className="rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                >
                  {t.products.addAnotherVariant}
                </MotionButton>
              ) : (
                <span />
              )}
              <MotionButton
                type="submit"
                variant="primary"
                haptic="none"
                loading={isPending}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                {isPending ? t.products.saving : t.products.saveProductBtn}
              </MotionButton>
            </div>
          </div>
        </form>
      </FloatingSheet>

      {/* 5. Product Summary / Details Modal (rendered before Edit/Add sheets so edits open on top) */}
      <FloatingSheet
        open={Boolean(summaryGroup)}
        onClose={() => setSummaryGroupName(null)}
        maxWidthClass="max-w-xl"
      >
        {summaryGroup && (
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-zinc-900">
                {t.products.summaryTitle}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    openEditGroupModal(summaryGroup);
                  }}
                  title={t.products.editProductBtn}
                  aria-label={`${t.products.editProductBtn} ${summaryGroup.name}`}
                  className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    openAddVariantModal(summaryGroup);
                  }}
                  title={t.products.addVariant}
                  aria-label={`${t.products.addVariant} ${summaryGroup.name}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white hover:bg-zinc-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSummaryGroupName(null)}
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/60 p-4">
              <div className="flex items-start gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-white">
                  {summaryGroup.coverPhotoKey ? (
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        const imgs = summaryGroup.coverPhotoKeys.map(
                          (k) =>
                            `/api/admin/products/photo?key=${encodeURIComponent(k)}`
                        );
                        setEnlargedImage({
                          src: imgs[0],
                          images: imgs,
                          initialIndex: 0,
                          title: summaryGroup.name,
                          subtitle: summaryGroup.category || undefined,
                        });
                      }}
                      className="h-full w-full cursor-zoom-in"
                    >
                      <img
                        src={`/api/admin/products/photo?key=${encodeURIComponent(summaryGroup.coverPhotoKey)}`}
                        alt={summaryGroup.name}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ) : (
                    <Gem className="h-6 w-6 text-zinc-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold text-zinc-900">
                    {summaryGroup.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {summaryGroup.category || "—"} ·{" "}
                    {summaryGroup.productType === "RING"
                      ? t.products.typeRing
                      : t.products.typeStandard}{" "}
                    ·{" "}
                    {summaryGroup.variants.length === 0
                      ? t.products.noVariantsBadge
                      : `${summaryGroup.variants.length} ${t.products.variantsCount}`}
                  </p>
                  {summaryGroup.productNotes && (
                    <p className="mt-2 text-xs leading-relaxed text-zinc-700">
                      {summaryGroup.productNotes}
                    </p>
                  )}
                </div>
              </div>

              {summaryGroup.coverPhotoKeys.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pt-1">
                  {summaryGroup.coverPhotoKeys.map((key, idx) => {
                    const imgs = summaryGroup.coverPhotoKeys.map(
                      (k) =>
                        `/api/admin/products/photo?key=${encodeURIComponent(k)}`
                    );
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setEnlargedImage({
                            src: imgs[idx],
                            images: imgs,
                            initialIndex: idx,
                            title: summaryGroup.name,
                            subtitle: summaryGroup.category || undefined,
                          });
                        }}
                        className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-white transition hover:opacity-90"
                      >
                        <img
                          src={imgs[idx]}
                          alt={`${summaryGroup.name} ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {summaryGroup.variants.length === 0 ? (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-zinc-500">
                  {t.products.variantSectionEmpty}
                </p>
                {summaryGroup.standalone && (
                  <div className="rounded-xl border border-zinc-200 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-zinc-900">
                            {summaryGroup.standalone.supplier || "—"}
                          </p>
                          {summaryGroup.productType === "RING" &&
                            summaryGroup.standalone.caratSize && (
                              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                                {summaryGroup.standalone.caratSize}
                              </span>
                            )}
                          {!summaryGroup.standalone.active && (
                            <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
                              Off
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500">
                          {formatCost(
                            summaryGroup.standalone.costCents,
                            summaryGroup.standalone.costCurrency
                          )}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-zinc-900">
                        {formatMYR(summaryGroup.standalone.priceCents)}
                      </span>
                    </div>

                    {summaryGroup.productType === "RING" &&
                      ((summaryGroup.standalone.ringSizes?.length ?? 0) > 0 ||
                        summaryGroup.standalone.ringOtherSize) && (
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {(summaryGroup.standalone.ringSizes ?? []).map((s) => (
                            <span
                              key={s}
                              className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700"
                            >
                              {s}
                            </span>
                          ))}
                          {summaryGroup.standalone.ringOtherSize && (
                            <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                              {t.manualOrder.otherSize}
                            </span>
                          )}
                        </div>
                      )}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {summaryGroup.variants.map((v) => {
                  const sizes = v.ringSizes ?? [];
                  return (
                    <div
                      key={v.id}
                      className="rounded-xl border border-zinc-200 bg-white p-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                            {v.photoKey ? (
                              <button
                                type="button"
                                onClick={() => {
                                  hapticTap();
                                  setEnlargedImage({
                                    src: `/api/admin/products/photo?key=${encodeURIComponent(v.photoKey!)}`,
                                    title: `${v.name} · ${v.spec}`,
                                    subtitle: v.supplier || undefined,
                                  });
                                }}
                                className="h-full w-full cursor-zoom-in"
                              >
                                <img
                                  src={`/api/admin/products/photo?key=${encodeURIComponent(v.photoKey)}`}
                                  alt={v.spec}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            ) : (
                              <Gem className="h-4 w-4 text-zinc-300" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate font-semibold text-zinc-900">
                                {v.spec}
                              </p>
                              {summaryGroup.productType === "RING" &&
                                v.caratSize && (
                                  <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                                    {v.caratSize}
                                  </span>
                                )}
                              {!v.active && (
                                <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
                                  Off
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-zinc-500">
                              {v.supplier || "—"} ·{" "}
                              {formatCost(v.costCents, v.costCurrency)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="mr-1 text-sm font-bold text-zinc-900">
                            {formatMYR(v.priceCents)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              hapticTap();
                              openEditVariantModal(v);
                            }}
                            aria-label={`Edit ${v.name} ${v.spec}`}
                            className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVariant(v)}
                            aria-label={`Delete ${v.name} ${v.spec}`}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {summaryGroup.productType === "RING" &&
                        (sizes.length > 0 || v.ringOtherSize) && (
                          <div className="mt-2.5 flex flex-wrap gap-1">
                            {sizes.map((s) => (
                              <span
                                key={s}
                                className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700"
                              >
                                {s}
                              </span>
                            ))}
                            {v.ringOtherSize && (
                              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                {t.manualOrder.otherSize}
                              </span>
                            )}
                          </div>
                        )}

                      {v.specNotes && (
                        <p className="mt-2 text-xs text-zinc-600">
                          {v.specNotes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </FloatingSheet>

      {/* 2. Add Variant under Existing Product Modal */}
      <FloatingSheet
        open={Boolean(addVariantTarget)}
        onClose={() => setAddVariantTarget(null)}
        maxWidthClass="max-w-lg"
      >
        {addVariantTarget && (
          <form
            onSubmit={handleAddSingleVariantSubmit}
            className="max-h-[92vh] w-full space-y-4 overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  {addVariantTarget.name}
                </h2>
                <p className="text-xs text-zinc-500">
                  {t.products.addAnotherVariant}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddVariantTarget(null)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {addVariantTarget.variants.length === 0 &&
              addVariantTarget.standalone &&
              (addVariantTarget.standalone.costCents > 0 ||
                addVariantTarget.standalone.priceCents > 0 ||
                Boolean(addVariantTarget.standalone.supplier)) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-amber-900">
                      {t.products.addVariantPromptExisting}
                    </span>
                    <input
                      required
                      value={promoteStandaloneSpec}
                      onChange={(e) => setPromoteStandaloneSpec(e.target.value)}
                      className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-amber-800">
                    {t.products.addVariantPromptHint}
                  </p>
                </div>
              )}

            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
                {singleVariant.preview ? (
                  <img
                    src={singleVariant.preview}
                    alt="Variant preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Gem className="h-5 w-5 text-zinc-300" />
                )}
              </div>
              <div className="space-y-1.5">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                  <Camera className="h-3.5 w-3.5" />
                  {singleVariant.preview
                    ? t.products.changeCrop
                    : t.products.uploadCrop}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file)
                        setCropQueue((prev) => [
                          ...prev,
                          {
                            file,
                            purpose: { kind: "single-variant" },
                          },
                        ]);
                    }}
                  />
                </label>
                <p className="text-[11px] text-zinc-500">
                  {t.products.variantPhotoToggle}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {addVariantTarget.productType === "RING" && (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    {t.products.caratLabel}
                  </span>
                  <input
                    required={!singleVariant.spec.trim()}
                    value={singleVariant.caratSize}
                    onChange={(e) =>
                      setSingleVariant((p) => ({
                        ...p,
                        caratSize: e.target.value,
                      }))
                    }
                    placeholder={t.products.caratPlaceholder}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                  />
                </label>
              )}
              <label
                className={`block ${
                  addVariantTarget.productType === "RING" ? "" : "sm:col-span-2"
                }`}
              >
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.fields.specLabel}
                </span>
                <input
                  required={
                    addVariantTarget.productType !== "RING" ||
                    !singleVariant.caratSize.trim()
                  }
                  value={singleVariant.spec}
                  onChange={(e) =>
                    setSingleVariant((p) => ({ ...p, spec: e.target.value }))
                  }
                  placeholder={t.products.fields.specPlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
              <div className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.fields.costLabel}
                </span>
                <div className="flex gap-2">
                  <select
                    value={singleVariant.costCurrency}
                    onChange={(e) =>
                      setSingleVariant((p) => ({
                        ...p,
                        costCurrency: e.target.value,
                      }))
                    }
                    className="rounded-xl border border-zinc-300 bg-white px-2.5 py-2.5 text-sm font-medium"
                  >
                    {COST_CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c === "CNY" ? "RMB" : c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={singleVariant.costAmount}
                    onChange={(e) =>
                      setSingleVariant((p) => ({
                        ...p,
                        costAmount: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm"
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
                  value={singleVariant.priceMYR}
                  onChange={(e) =>
                    setSingleVariant((p) => ({
                      ...p,
                      priceMYR: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.fields.supplierLabel}
                </span>
                <input
                  value={singleVariant.supplier}
                  onChange={(e) =>
                    setSingleVariant((p) => ({
                      ...p,
                      supplier: e.target.value,
                    }))
                  }
                  placeholder={t.products.fields.supplierPlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.specNotesLabel}
                </span>
                <input
                  value={singleVariant.specNotes}
                  onChange={(e) =>
                    setSingleVariant((p) => ({
                      ...p,
                      specNotes: e.target.value,
                    }))
                  }
                  placeholder={t.products.specNotesPlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>

            {addVariantTarget.productType === "RING" && (
              <SizeOptionsEditor
                sizes={singleVariant.sizeOptions}
                allowOther={singleVariant.allowOtherSize}
                onChangeSizes={(next) =>
                  setSingleVariant((p) => ({ ...p, sizeOptions: next }))
                }
                onChangeAllowOther={(next) =>
                  setSingleVariant((p) => ({ ...p, allowOtherSize: next }))
                }
              />
            )}

            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
              <input
                type="checkbox"
                checked={singleVariant.active}
                onChange={(e) =>
                  setSingleVariant((p) => ({ ...p, active: e.target.checked }))
                }
              />
              {t.products.activeForOrders}
            </label>

            {photoError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {photoError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <MotionButton
                type="button"
                variant="secondary"
                onClick={() => setAddVariantTarget(null)}
                className="rounded-xl px-4 py-2.5 text-sm font-medium"
              >
                {t.products.cancel}
              </MotionButton>
              <MotionButton
                type="submit"
                variant="primary"
                haptic="none"
                loading={isPending}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                {isPending ? t.products.saving : t.products.saveVariantBtn}
              </MotionButton>
            </div>
          </form>
        )}
      </FloatingSheet>

      {/* 3. Edit Product Metadata Modal */}
      <FloatingSheet
        open={Boolean(editingGroup)}
        onClose={() => setEditingGroup(null)}
        maxWidthClass="max-w-lg"
      >
        {editingGroup && (
          <form
            onSubmit={handleSaveGroupMeta}
            className="max-h-[92vh] w-full space-y-4 overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900">
                {t.products.editProductTitle}
              </h2>
              <button
                type="button"
                onClick={() => setEditingGroup(null)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ProductGalleryEditor
              items={editGallery}
              label={t.products.productPhotosLabel}
              addLabel={t.products.addPhotoBtn}
              onPickFiles={(files) =>
                setCropQueue((prev) => [
                  ...prev,
                  ...files.map((file) => ({
                    file,
                    purpose: { kind: "edit-gallery" as const },
                  })),
                ])
              }
              onRemove={(uid) =>
                setEditGallery((prev) => {
                  const target = prev.find((p) => p.uid === uid);
                  if (target?.file && target.preview.startsWith("blob:")) {
                    URL.revokeObjectURL(target.preview);
                  }
                  return prev.filter((p) => p.uid !== uid);
                })
              }
            />

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.products.fields.nameLabel}
              </span>
              <input
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>

            <CategorySelectField
              value={groupCategory}
              onChange={setGroupCategory}
              categories={categories}
              label={t.products.fields.categoryLabel}
              selectPrompt={t.products.selectCategory}
              manageLabel={t.products.manageCategories}
              emptyHint={t.products.noCategoriesHint}
            />

            <ProductTypeToggle
              value={editProductType}
              onChange={setEditProductType}
              label={t.products.productTypeLabel}
              standardLabel={t.products.typeStandard}
              ringLabel={t.products.typeRing}
            />

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.products.productNotesLabel}
              </span>
              <textarea
                rows={3}
                value={groupNotes}
                onChange={(e) => setGroupNotes(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>

            {editingGroup.variants.length === 0 && editingGroup.standalone && (
              <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/60 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {editProductType === "RING" && (
                    <label className="block sm:col-span-2">
                      <span className="mb-1 block text-xs font-medium text-zinc-700">
                        {t.products.caratLabel}
                      </span>
                      <input
                        value={editStandaloneCarat}
                        onChange={(e) => setEditStandaloneCarat(e.target.value)}
                        placeholder={t.products.caratPlaceholder}
                        className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
                      />
                    </label>
                  )}
                  <div className="block">
                    <span className="mb-1 block text-xs font-medium text-zinc-700">
                      {t.products.fields.costLabel}
                    </span>
                    <div className="flex gap-2">
                      <select
                        value={editStandaloneCurrency}
                        onChange={(e) =>
                          setEditStandaloneCurrency(e.target.value)
                        }
                        className="rounded-xl border border-zinc-300 bg-white px-2.5 py-2 text-sm font-medium"
                      >
                        {COST_CURRENCIES.map((c) => (
                          <option key={c} value={c}>
                            {c === "CNY" ? "RMB" : c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editStandaloneCost}
                        onChange={(e) => setEditStandaloneCost(e.target.value)}
                        className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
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
                      value={editStandalonePrice}
                      onChange={(e) => setEditStandalonePrice(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-medium text-zinc-700">
                      {t.products.fields.supplierLabel}
                    </span>
                    <input
                      value={editStandaloneSupplier}
                      onChange={(e) =>
                        setEditStandaloneSupplier(e.target.value)
                      }
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                {editProductType === "RING" && (
                  <SizeOptionsEditor
                    sizes={editStandaloneSizes}
                    allowOther={editStandaloneAllowOther}
                    onChangeSizes={setEditStandaloneSizes}
                    onChangeAllowOther={setEditStandaloneAllowOther}
                  />
                )}

                <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
                  <input
                    type="checkbox"
                    checked={editStandaloneActive}
                    onChange={(e) =>
                      setEditStandaloneActive(e.target.checked)
                    }
                  />
                  {t.products.activeForOrders}
                </label>
              </div>
            )}

            {photoError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {photoError}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDeleteProductGroup(editingGroup)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.products.deleteProductBtn}
              </button>
              <div className="flex items-center gap-2">
                <MotionButton
                  type="button"
                  variant="secondary"
                  onClick={() => setEditingGroup(null)}
                  className="rounded-xl px-4 py-2.5 text-sm font-medium"
                >
                  {t.products.cancel}
                </MotionButton>
                <MotionButton
                  type="submit"
                  variant="primary"
                  haptic="none"
                  loading={isPending}
                  className="rounded-xl px-5 py-2.5 text-sm font-semibold"
                >
                  {isPending ? t.products.saving : t.products.saveChanges}
                </MotionButton>
              </div>
            </div>
          </form>
        )}
      </FloatingSheet>

      {/* 4. Edit Variant Modal (Own Photo + Flexible Sizes + Fields) */}
      <FloatingSheet
        open={Boolean(editingVariant)}
        onClose={() => setEditingVariant(null)}
        maxWidthClass="max-w-lg"
      >
        {editingVariant && (
          <form
            onSubmit={handleSaveVariantEdit}
            className="max-h-[92vh] w-full space-y-4 overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  {t.products.editVariantTitle}
                </h2>
                <p className="text-xs text-zinc-500">{editingVariant.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingVariant(null)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
                {vPhotoPreview ? (
                  <img
                    src={vPhotoPreview}
                    alt="Variant preview"
                    className="h-full w-full object-cover"
                  />
                ) : !removeVPhoto && editingVariant.photoKey ? (
                  <img
                    src={`/api/admin/products/photo?key=${encodeURIComponent(editingVariant.photoKey)}`}
                    alt={editingVariant.spec}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Gem className="h-6 w-6 text-zinc-300" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                    <Camera className="h-3.5 w-3.5" />
                    {(!removeVPhoto && editingVariant.photoKey) || vPhotoPreview
                      ? t.products.changeCrop
                      : t.products.uploadCrop}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) {
                          setRemoveVPhoto(false);
                          setCropQueue((prev) => [
                            ...prev,
                            {
                              file,
                              purpose: { kind: "edit-variant" },
                            },
                          ]);
                        }
                      }}
                    />
                  </label>
                  {((!removeVPhoto && editingVariant.photoKey) ||
                    vPhotoPreview) && (
                    <button
                      type="button"
                      onClick={() => {
                        setRemoveVPhoto(true);
                        setVPhotoFile(null);
                        if (vPhotoPreview) URL.revokeObjectURL(vPhotoPreview);
                        setVPhotoPreview(null);
                      }}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                    >
                      {t.products.removePhoto}
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">
                  {t.products.variantPhotoToggle}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(editingVariant.productType === "RING" ||
                detectRingType(editingVariant.category) === "RING") && (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-700">
                    {t.products.caratLabel}
                  </span>
                  <input
                    required={!vSpec.trim()}
                    value={vCaratSize}
                    onChange={(e) => setVCaratSize(e.target.value)}
                    placeholder={t.products.caratPlaceholder}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                  />
                </label>
              )}

              <label
                className={`block ${
                  editingVariant.productType === "RING" ||
                  detectRingType(editingVariant.category) === "RING"
                    ? ""
                    : "sm:col-span-2"
                }`}
              >
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.fields.specLabel}
                </span>
                <input
                  required={
                    (editingVariant.productType !== "RING" &&
                      detectRingType(editingVariant.category) !== "RING") ||
                    !vCaratSize.trim()
                  }
                  value={vSpec}
                  onChange={(e) => setVSpec(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>

              <div className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.fields.costLabel}
                </span>
                <div className="flex gap-2">
                  <select
                    value={vCostCurrency}
                    onChange={(e) => setVCostCurrency(e.target.value)}
                    className="rounded-xl border border-zinc-300 bg-white px-2.5 py-2.5 text-sm font-medium"
                  >
                    {COST_CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c === "CNY" ? "RMB" : c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={vCostAmount}
                    onChange={(e) => setVCostAmount(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm"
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
                  value={vPriceMYR}
                  onChange={(e) => setVPriceMYR(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.fields.supplierLabel}
                </span>
                <input
                  value={vSupplier}
                  onChange={(e) => setVSupplier(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.products.specNotesLabel}
                </span>
                <input
                  value={vSpecNotes}
                  onChange={(e) => setVSpecNotes(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>

            {(editingVariant.productType === "RING" ||
              detectRingType(editingVariant.category) === "RING") && (
              <SizeOptionsEditor
                sizes={vSizes}
                allowOther={vAllowOther}
                onChangeSizes={setVSizes}
                onChangeAllowOther={setVAllowOther}
              />
            )}

            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
              <input
                type="checkbox"
                checked={vActive}
                onChange={(e) => setVActive(e.target.checked)}
              />
              {t.products.activeForOrders}
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <MotionButton
                type="button"
                variant="secondary"
                onClick={() => setEditingVariant(null)}
                className="rounded-xl px-4 py-2.5 text-sm font-medium"
              >
                {t.products.cancel}
              </MotionButton>
              <MotionButton
                type="submit"
                variant="primary"
                haptic="none"
                loading={isPending}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                {isPending ? t.products.saving : t.products.saveVariantBtn}
              </MotionButton>
            </div>
          </form>
        )}
      </FloatingSheet>

      <ImageLightbox
        image={enlargedImage}
        onClose={() => setEnlargedImage(null)}
        zIndexClass="z-[70]"
      />

      {cropTarget && (
        <SquareImageCropper
          file={cropTarget.file}
          onCancel={() => setCropQueue((prev) => prev.slice(1))}
          onCropped={(croppedFile, previewUrl) => {
            const purpose = cropTarget.purpose;
            setCropQueue((prev) => prev.slice(1));
            setPhotoError(null);

            if (purpose.kind === "new-gallery") {
              setNewGallery((prev) => [
                ...prev,
                {
                  uid: crypto.randomUUID(),
                  file: croppedFile,
                  preview: previewUrl,
                },
              ]);
            } else if (purpose.kind === "edit-gallery") {
              setEditGallery((prev) => [
                ...prev,
                {
                  uid: crypto.randomUUID(),
                  file: croppedFile,
                  preview: previewUrl,
                },
              ]);
            } else if (purpose.kind === "new-variant") {
              setNewVariants((prev) =>
                prev.map((item) => {
                  if (item.uid !== purpose.uid) return item;
                  if (item.preview) URL.revokeObjectURL(item.preview);
                  return { ...item, file: croppedFile, preview: previewUrl };
                })
              );
            } else if (purpose.kind === "single-variant") {
              if (singleVariant.preview)
                URL.revokeObjectURL(singleVariant.preview);
              setSingleVariant((p) => ({
                ...p,
                file: croppedFile,
                preview: previewUrl,
              }));
            } else if (purpose.kind === "edit-variant") {
              if (vPhotoPreview) URL.revokeObjectURL(vPhotoPreview);
              setVPhotoFile(croppedFile);
              setVPhotoPreview(previewUrl);
            }
          }}
        />
      )}
    </div>
  );
}
