"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
} from "@/app/admin/actions";
import { useLocale } from "./LocaleProvider";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export function CategoriesManager({
  categories,
}: {
  categories: CategoryRow[];
}) {
  const router = useRouter();
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [addOpen, setAddOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");

  const filteredCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) =>
      [c.name, c.slug, c.description].join(" ").toLowerCase().includes(q)
    );
  }, [categories, query]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await createCategoryAction({ name, description });
      setName("");
      setDescription("");
      setAddOpen(false);
      router.refresh();
    });
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    startTransition(async () => {
      await updateCategoryAction({
        id: editing.id,
        name: editName,
        description: editDescription,
      });
      setEditing(null);
      router.refresh();
    });
  }

  function handleDelete(cat: CategoryRow) {
    if (!window.confirm(`${t.categories.deleteConfirm}\n${cat.name}`)) {
      return;
    }
    startTransition(async () => {
      await deleteCategoryAction(cat.id);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Page Title + Inline + Add Button */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {t.categories.title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{t.categories.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-900 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {addOpen ? t.orders.closeForm : t.categories.addBtn}
        </button>
      </div>

      {/* Floating Add Category Modal / Bottom-Sheet */}
      {addOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
          <div
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[1px]"
            onClick={() => setAddOpen(false)}
          />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-md space-y-4 rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900">
                {t.categories.addBtn}
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.categories.nameLabel}
              </span>
              <input
                required
                placeholder={t.categories.namePlaceholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.categories.descLabel}
              </span>
              <input
                placeholder={t.categories.descPlaceholder}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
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
                {isPending ? t.products.saving : t.categories.addBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Top Search Bar */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.categories.searchPlaceholder}
            className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-zinc-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredCategories.map((cat) => (
          <div
            key={cat.id}
            className="flex items-start justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-zinc-900">{cat.name}</p>
              <p className="truncate text-xs text-zinc-400">/{cat.slug}</p>
              {cat.description && (
                <p className="mt-2 text-xs text-zinc-600">{cat.description}</p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setEditing(cat);
                  setEditName(cat.name);
                  setEditDescription(cat.description);
                }}
                aria-label={`Edit ${cat.name}`}
                className="rounded-xl p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(cat)}
                aria-label={`Delete ${cat.name}`}
                className="rounded-xl p-2 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
          <div
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[1px]"
            onClick={() => setEditing(null)}
          />
          <form
            onSubmit={handleSaveEdit}
            className="relative z-10 w-full max-w-md space-y-4 rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-900">
                {t.categories.editTitle}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.categories.nameLabel}
              </span>
              <input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder={t.categories.namePlaceholder}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {t.categories.descLabel}
              </span>
              <input
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder={t.categories.descPlaceholder}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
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
                {isPending ? t.products.saving : t.categories.saveChanges}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
