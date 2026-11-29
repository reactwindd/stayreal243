"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type ShippingRegion = "WEST_MY" | "EAST_MY";

export interface CartItem {
  /** Composite key: `${productId}::${caratLabel}::${ringSize}` */
  lineKey: string;
  productId: string;
  groupPrimaryId: string;
  name: string;
  spec: string;
  caratLabel: string;
  ringSize: string;
  qty: number;
  unitPriceCents: number;
  photoKey: string | null;
  unavailable?: boolean;
}

interface StoreCartContextValue {
  items: CartItem[];
  shippingRegion: ShippingRegion;
  setShippingRegion: (region: ShippingRegion) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  itemCount: number;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  westShippingCents: number;
  eastShippingCents: number;
  addItem: (item: Omit<CartItem, "lineKey" | "unavailable">) => void;
  updateQty: (lineKey: string, qty: number) => void;
  removeItem: (lineKey: string) => void;
  clearCart: () => void;
  syncCart: () => Promise<void>;
}

const STORAGE_KEY = "stayreal243_bag_v1";

const StoreCartContext = createContext<StoreCartContextValue | null>(null);

export function publicPhotoSrc(key: string | null | undefined): string | null {
  if (!key) return null;
  return `/api/products/photo?key=${encodeURIComponent(key)}`;
}

export function buildCartLineKey(
  productId: string,
  caratLabel: string,
  ringSize: string
): string {
  return `${productId}::${caratLabel.trim()}::${ringSize.trim()}`;
}

export function StoreCartProvider({
  westShippingCents,
  eastShippingCents,
  children,
}: {
  westShippingCents: number;
  eastShippingCents: number;
  children: React.ReactNode;
}) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [shippingRegion, setShippingRegion] =
    useState<ShippingRegion>("WEST_MY");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          items?: CartItem[];
          shippingRegion?: ShippingRegion;
        };
        if (Array.isArray(parsed.items)) {
          setItems(
            parsed.items
              .filter(
                (it) =>
                  typeof it.lineKey === "string" &&
                  typeof it.productId === "string" &&
                  typeof it.name === "string" &&
                  typeof it.qty === "number" &&
                  it.qty >= 1
              )
              .map((it) => ({
                ...it,
                qty: Math.min(99, Math.max(1, Math.floor(it.qty))),
              }))
          );
        }
        if (
          parsed.shippingRegion === "WEST_MY" ||
          parsed.shippingRegion === "EAST_MY"
        ) {
          setShippingRegion(parsed.shippingRegion);
        }
      }
    } catch {
      // Ignore corrupt localStorage payloads
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ items, shippingRegion })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [items, shippingRegion, hydrated]);

  const syncCart = useCallback(async () => {
    const productIds = Array.from(new Set(items.map((i) => i.productId)));
    if (productIds.length === 0) return;

    try {
      const res = await fetch("/api/store/cart-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        items?: Record<
          string,
          {
            id: string;
            active: boolean;
            name?: string;
            spec?: string;
            priceCents?: number;
            caratOptions?: Array<{ label: string; priceCents: number }> | null;
            photoKey?: string | null;
          }
        >;
      };
      const syncedMap = data.items;
      if (!syncedMap) return;

      setItems((prev) =>
        prev.map((item) => {
          const serverRow = syncedMap[item.productId];
          if (!serverRow || !serverRow.active) {
            return { ...item, unavailable: true };
          }
          const matchedCarat = serverRow.caratOptions?.find(
            (c) => c.label === item.caratLabel
          );
          const nextPrice =
            matchedCarat?.priceCents ??
            serverRow.priceCents ??
            item.unitPriceCents;
          return {
            ...item,
            unavailable: false,
            name: serverRow.name ?? item.name,
            spec: serverRow.spec ?? item.spec,
            unitPriceCents: nextPrice,
            photoKey: serverRow.photoKey ?? item.photoKey,
          };
        })
      );
    } catch {
      // Keep cached items on transient network issues
    }
  }, [items]);

  const addItem = useCallback(
    (incoming: Omit<CartItem, "lineKey" | "unavailable">) => {
      const safeQty = Math.min(99, Math.max(1, Math.floor(incoming.qty)));
      const lineKey = buildCartLineKey(
        incoming.productId,
        incoming.caratLabel,
        incoming.ringSize
      );
      setItems((prev) => {
        const existingIdx = prev.findIndex((x) => x.lineKey === lineKey);
        if (existingIdx >= 0) {
          return prev.map((x, idx) =>
            idx === existingIdx
              ? {
                  ...x,
                  qty: Math.min(99, x.qty + safeQty),
                  unitPriceCents: incoming.unitPriceCents,
                  photoKey: incoming.photoKey ?? x.photoKey,
                  unavailable: false,
                }
              : x
          );
        }
        return [
          ...prev,
          { ...incoming, lineKey, qty: safeQty, unavailable: false },
        ];
      });
      setDrawerOpen(true);
    },
    []
  );

  const updateQty = useCallback((lineKey: string, qty: number) => {
    if (qty <= 0) {
      setItems((prev) => prev.filter((x) => x.lineKey !== lineKey));
      return;
    }
    const clamped = Math.min(99, Math.floor(qty));
    setItems((prev) =>
      prev.map((x) => (x.lineKey === lineKey ? { ...x, qty: clamped } : x))
    );
  }, []);

  const removeItem = useCallback((lineKey: string) => {
    setItems((prev) => prev.filter((x) => x.lineKey !== lineKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const activeItems = useMemo(
    () => items.filter((item) => !item.unavailable),
    [items]
  );

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.qty, 0),
    [items]
  );

  const subtotalCents = useMemo(
    () =>
      activeItems.reduce(
        (sum, item) => sum + item.unitPriceCents * item.qty,
        0
      ),
    [activeItems]
  );

  const shippingCents = useMemo(() => {
    if (activeItems.length === 0) return 0;
    return shippingRegion === "EAST_MY" ? eastShippingCents : westShippingCents;
  }, [activeItems.length, shippingRegion, eastShippingCents, westShippingCents]);

  const totalCents = subtotalCents + shippingCents;

  return (
    <StoreCartContext.Provider
      value={{
        items,
        shippingRegion,
        setShippingRegion,
        drawerOpen,
        setDrawerOpen,
        itemCount,
        subtotalCents,
        shippingCents,
        totalCents,
        westShippingCents,
        eastShippingCents,
        addItem,
        updateQty,
        removeItem,
        clearCart,
        syncCart,
      }}
    >
      {children}
    </StoreCartContext.Provider>
  );
}

export function useStoreCart() {
  const ctx = useContext(StoreCartContext);
  if (!ctx) {
    throw new Error("useStoreCart must be used within StoreCartProvider");
  }
  return ctx;
}
