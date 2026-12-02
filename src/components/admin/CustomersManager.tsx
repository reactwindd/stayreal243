"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  deleteCustomerAction,
  migrateCustomersFromOrdersAction,
  upsertCustomerAction,
} from "@/app/admin/actions";
import type { EnrichedCustomerSummary } from "@/lib/customer-matching";
import { formatMYR } from "@/lib/format";
import { hapticError, hapticSuccess, hapticWarning } from "@/lib/haptics";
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

type SortKey = "recent" | "spent" | "orders";

export function CustomersManager({
  customers,
  unlinkedOrderCount = 0,
}: {
  customers: Array<
    CustomerRow & Partial<Omit<EnrichedCustomerSummary, keyof CustomerRow>>
  >;
  unlinkedOrderCount?: number;
}) {
  const router = useRouter();
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [onlyRepeat, setOnlyRepeat] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("recent");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  const [name, setName] = useState("");
  const [ig, setIg] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (onlyRepeat && (c.orderCount ?? 0) < 2) return false;
      if (!q) return true;
      return [
        c.name,
        c.ig,
        c.phone,
        c.address,
        c.notes,
        ...(c.recentOrders ?? []).map((o) => o.code),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortKey === "spent") {
        return (b.paidSpentCents ?? 0) - (a.paidSpentCents ?? 0);
      }
      if (sortKey === "orders") {
        return (b.orderCount ?? 0) - (a.orderCount ?? 0);
      }
      const dateA = a.lastOrderDate ?? "";
      const dateB = b.lastOrderDate ?? "";
      if (dateA !== dateB) return dateB.localeCompare(dateA);
      return (b.orderCount ?? 0) - (a.orderCount ?? 0);
    });
  }, [customers, query, onlyRepeat, sortKey]);

  function openCreate() {
    setFormError(null);
    setEditingId(undefined);
    setName("");
    setIg("");
    setPhone("");
    setAddress("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(c: CustomerRow) {
    setFormError(null);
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
    setFormError(null);
    startTransition(async () => {
      try {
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
      } catch (err) {
        hapticError();
        setFormError(
          err instanceof Error ? err.message : "Failed to save customer."
        );
      }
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

  async function handleMigrateFromOrders() {
    setSyncMsg(null);
    setSyncing(true);
    try {
      const res = await migrateCustomersFromOrdersAction();
      hapticSuccess();
      setSyncMsg(
        `Linked ${res.linkedOrders} order(s) · Created ${res.createdCustomers} profile(s) · Updated ${res.updatedCustomers}${
          res.skippedNoIdentifier > 0
            ? ` (Skipped ${res.skippedNoIdentifier} without IG/phone)`
            : ""
        }.`
      );
      router.refresh();
    } catch (err) {
      hapticError();
      setSyncMsg(
        err instanceof Error ? err.message : "Failed to sync from orders."
      );
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header + Sync + Add Customer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="admin-page-title min-w-0 truncate text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          {t.customers.title}
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          <MotionButton
            type="button"
            variant="secondary"
            haptic="none"
            disabled={syncing}
            onClick={handleMigrateFromOrders}
            className="shrink-0 rounded-xl px-3 py-2 text-xs font-medium sm:text-sm"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${syncing ? "animate-spin" : ""}`}
            />
            {syncing ? t.customers.syncing : t.customers.syncBtn}
          </MotionButton>
          <MotionButton
            type="button"
            variant="primary"
            onClick={openCreate}
            className="shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" />
            {t.customers.addBtn}
          </MotionButton>
        </div>
      </div>

      {unlinkedOrderCount > 0 && !syncMsg && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
          <span>
            {t.customers.unlinkedHintPrefix}
            <strong>{unlinkedOrderCount}</strong>{" "}
            {t.customers.unlinkedHintSuffix}
          </span>
          <button
            type="button"
            disabled={syncing}
            onClick={handleMigrateFromOrders}
            className="shrink-0 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
          >
            {syncing ? t.customers.syncing : t.customers.syncBtn}
          </button>
        </div>
      )}

      {syncMsg && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs font-medium text-zinc-700 shadow-xs">
          <span>{syncMsg}</span>
          <button
            type="button"
            onClick={() => setSyncMsg(null)}
            className="rounded p-1 text-zinc-400 hover:text-zinc-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search, Repeat Filter & Sort Bar */}
      <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.customers.searchPlaceholder}
              className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-zinc-900"
            />
          </div>

          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            aria-label="Sort customers"
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700"
          >
            <option value="recent">{t.customers.sortRecent}</option>
            <option value="spent">{t.customers.sortSpent}</option>
            <option value="orders">{t.customers.sortOrders}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyRepeat(false)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
              !onlyRepeat
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {t.customers.filterAll} ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => setOnlyRepeat(true)}
            className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
              onlyRepeat
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {t.customers.filterRepeat} (
            {customers.filter((c) => (c.orderCount ?? 0) >= 2).length})
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
          <Users className="mx-auto mb-2 h-8 w-8 text-zinc-300" />
          <p className="text-sm text-zinc-500">{t.customers.empty}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => {
            const orderCount = c.orderCount ?? 0;
            const paidSpentCents = c.paidSpentCents ?? 0;
            const recentOrders = c.recentOrders ?? [];

            return (
              <article
                key={c.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate font-semibold text-zinc-900">
                          {c.name}
                        </p>
                        {orderCount >= 2 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            <Sparkles className="h-2.5 w-2.5" />
                            {t.customers.repeatBadge}
                          </span>
                        )}
                      </div>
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

                  {/* Order & Spend Metrics */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-zinc-100 bg-zinc-50/80 p-2.5 text-center">
                    <div>
                      <p className="text-[10px] text-zinc-500">
                        {t.customers.ordersStat}
                      </p>
                      <p className="mt-0.5 text-xs font-bold tabular-nums text-zinc-900">
                        {orderCount}
                      </p>
                    </div>
                    <div className="border-x border-zinc-200/70 px-1">
                      <p className="text-[10px] text-zinc-500">
                        {t.customers.spentStat}
                      </p>
                      <p className="mt-0.5 truncate text-xs font-bold tabular-nums text-zinc-900">
                        {formatMYR(paidSpentCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-500">
                        {t.customers.lastOrderStat}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] font-medium tabular-nums text-zinc-700">
                        {c.lastOrderDate ?? "—"}
                      </p>
                    </div>
                  </div>

                  {c.address && (
                    <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-600">
                      {c.address}
                    </p>
                  )}

                  {recentOrders.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                        {t.customers.recentOrdersLabel}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {recentOrders.map((ro) => (
                          <span
                            key={ro.id}
                            className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium tabular-nums text-zinc-700"
                          >
                            {ro.code} · {formatMYR(ro.totalCents)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {c.notes && (
                    <p className="rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-500">
                      {c.notes}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Floating Add / Edit Customer Modal */}
      <FloatingSheet open={modalOpen} onClose={() => setModalOpen(false)}>
        <form
          onSubmit={handleSave}
          className="max-h-[92vh] w-full space-y-4 overflow-y-auto overscroll-contain rounded-t-2xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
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

          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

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
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t.customers.addressPlaceholder}
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm leading-relaxed"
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
