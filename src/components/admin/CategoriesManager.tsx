"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { createCategoryAction } from "@/app/admin/actions";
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
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await createCategoryAction({ name, description });
      setName("");
      setDescription("");
    });
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:grid-cols-3"
      >
        <input
          required
          placeholder="Category Name (e.g. Rings, Bracelets)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-xl border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          placeholder="Description (Optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="rounded-xl border border-zinc-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {isPending ? t.products.saving : t.categories.addBtn}
        </button>
      </form>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <div
            key={cat.id}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
          >
            <p className="font-semibold text-zinc-900">{cat.name}</p>
            <p className="text-xs text-zinc-400">/{cat.slug}</p>
            {cat.description && (
              <p className="mt-2 text-xs text-zinc-600">{cat.description}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
