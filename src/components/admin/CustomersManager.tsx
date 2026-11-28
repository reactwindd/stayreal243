"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, Trash2, Users, X } from "lucide-react";
import {
  deleteCustomerAction,
  upsertCustomerAction,
} from "@/app/admin/actions";
import { hapticSuccess, hapticWarning } from "@/lib/haptics";
import { FloatingSheet } from "./FloatingSheet";
import { useLocale } from "./LocaleProvider";
import { MotionButton } from "./MotionButton";

export interface CustomerRow {
  id: string;
  name: string;
  ig: string;
  phone: string;
  address: string;
  notes: string;
}

export function CustomersManager({
  customers,
}: {
  customers: CustomerRow[];
}) {
  const router = useRouter();
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  const [name, setName] = useState("");
  const [ig, setIg] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      [c.name, c.ig, c.phone, c.address, c.notes]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [customers, query]);

  function openCreate() {
    setEditingId(undefined);
    setName("");
    setIg("");
    setPhone("");
    setAddress("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(c: CustomerRow) {
    setEditingId(c.id);
    setName(c.name);
    setIg(c.ig);
    setPhone(c.phone);
    setAddress(c.address);
    setNotes(c.notes);
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await upsertCustomerAction({
        id: editingId,
        name,
        ig,
        phone,
        address,
        notes,
      });
      hapticSuccess();
      setModalOpen(false);
      router.refresh();
    });
  }

  function handleDelete(c: CustomerRow) {
    if (!window.confirm(`${t.customers.deleteConfirm}\n${c.name}`)) return;
    startTransition(async () => {
      await deleteCustomerAction(c.id);
      hapticWarning();
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Header + Inline + Add Customer */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {t.customers.title}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{t.customers.subtitle}</p>
        </div>
        <MotionButton
          type="button"
          variant="primary"
          onClick={openCreate}
          className="shrink-0 rounded-xl px-3.5 py-2.5 text-sm font-semibold"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {t.customers.addBtn}
        </MotionButton>
      </div>

      {/* Top Search Bar */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.customers.searchPlaceholder}
            className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-zinc-900"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
          <Users className="mx-auto mb-2 h-8 w-8 text-zinc-300" />
          <p className="text-sm text-zinc-500">{t.customers.empty}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <article
              key={c.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-zinc-900">
                    {c.name}
                  </p>
                  <p className="truncate text-xs text-zinc-500">
                    {c.ig ? `@${c.ig.replace(/^@/, "")}` : "—"}
                    {c.phone ? ` · ${c.phone}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    aria-label={`Edit ${c.name}`}
                    className="rounded-xl p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c)}
                    aria-label={`Delete ${c.name}`}
                    className="rounded-xl p-2 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {c.address && (
                <p className="text-xs leading-relaxed text-zinc-600">
                  {c.address}
                </p>
              )}
              {c.notes && (
                <p className="rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-500">
                  {c.notes}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Floating Add / Edit Customer Modal */}
      <FloatingSheet open={modalOpen} onClose={() => setModalOpen(false)}>
        <form
          onSubmit={handleSave}
          className="max-h-[92vh] w-full space-y-4 overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900">
                {editingId ? t.customers.editTitle : t.customers.addBtn}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.customers.nameLabel}
                </span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.customers.namePlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.customers.igLabel}
                </span>
                <input
                  value={ig}
                  onChange={(e) => setIg(e.target.value)}
                  placeholder={t.customers.igPlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.customers.phoneLabel}
                </span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.customers.phonePlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.customers.addressLabel}
                </span>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.customers.addressPlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  {t.customers.notesLabel}
                </span>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.customers.notesPlaceholder}
                  className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <MotionButton
                type="button"
                variant="secondary"
                onClick={() => setModalOpen(false)}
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
                {isPending
                  ? t.products.saving
                  : editingId
                    ? t.customers.saveChanges
                    : t.customers.addBtn}
              </MotionButton>
            </div>
        </form>
      </FloatingSheet>
    </div>
  );
}
