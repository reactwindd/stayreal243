import { desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  auditLogs,
  authenticators,
  categories,
  customers,
  orderLines,
  orders,
  products,
  storeSettings,
} from "@/db/schema";
import { requireAdmin } from "@/lib/admin-guard";
import { computeOrderTotalCents } from "@/lib/format";

export async function getAdminOverviewData() {
  await requireAdmin();
  const db = getDb();

  const [allOrders, allLines, allProducts] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(isNull(orders.deletedAt))
      .orderBy(desc(orders.orderDate), desc(orders.createdAt)),
    db.select().from(orderLines),
    db.select().from(products),
  ]);

  const prodCover = (p: (typeof allProducts)[number]) =>
    p.coverPhotoKey ?? p.coverPhotoKeys?.[0] ?? null;

  const productById = new Map(allProducts.map((p) => [p.id, p]));
  const coverByName = new Map<string, string>();
  for (const p of allProducts) {
    const cover = prodCover(p);
    if (!coverByName.has(p.name) && cover) {
      coverByName.set(p.name, cover);
    }
  }

  const linesByOrder = new Map<
    string,
    Array<(typeof allLines)[number] & { photoKey: string | null }>
  >();
  for (const line of allLines) {
    const prod = line.productId ? productById.get(line.productId) : undefined;
    const isStandalone = prod
      ? prod.spec.trim() === ""
      : line.spec.trim() === "";
    const resolvedPhoto = isStandalone
      ? ((prod ? prodCover(prod) : null) ?? coverByName.get(line.name) ?? null)
      : (prod?.photoKey ?? null);
    const existing = linesByOrder.get(line.orderId) ?? [];
    existing.push({ ...line, photoKey: resolvedPhoto });
    linesByOrder.set(line.orderId, existing);
  }

  let pendingApprovals = 0;
  let ordersToShip = 0;
  let totalRevenueCents = 0;
  let itemsToOrderFactory = 0;

  const enrichedOrders = allOrders.map((order) => {
    const lines = linesByOrder.get(order.id) ?? [];
    const totalCents = computeOrderTotalCents({
      shippingCents: order.shippingCents,
      discountCents: order.discountCents,
      lines,
    });

    if (order.status === "PENDING") pendingApprovals += 1;
    if (order.status === "APPROVED") ordersToShip += 1;
    if (order.status === "APPROVED" || order.status === "SHIPPED") {
      totalRevenueCents += totalCents;
      for (const line of lines) {
        itemsToOrderFactory += Math.max(0, line.qty - line.bought);
      }
    }

    return {
      ...order,
      lines,
      totalCents,
    };
  });

  return {
    kpis: {
      pendingApprovals,
      ordersToShip,
      totalRevenueCents,
      itemsToOrderFactory,
    },
    orders: enrichedOrders,
  };
}

export interface ProcurementGroup {
  key: string;
  productId: string | null;
  photoKey: string | null;
  name: string;
  spec: string;
  supplier: string;
  costCents: number;
  costCurrency: string;
  ringSize: string;
  customSize: string;
  customColor: string;
  totalQty: number;
  boughtQty: number;
  toOrderQty: number;
  lines: Array<{
    lineId: string;
    orderId: string;
    orderCode: string;
    customerName: string;
    ig: string;
    qty: number;
    bought: number;
  }>;
}

export async function getFactoryProcurementData(includePending = false) {
  await requireAdmin();
  const db = getDb();

  const [activeOrders, allLines, allProducts] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(isNull(orders.deletedAt))
      .orderBy(desc(orders.orderDate)),
    db.select().from(orderLines),
    db.select().from(products),
  ]);

  const prodCover = (p: (typeof allProducts)[number]) =>
    p.coverPhotoKey ?? p.coverPhotoKeys?.[0] ?? null;
  const productById = new Map(allProducts.map((p) => [p.id, p]));
  const coverByName = new Map<string, string>();
  for (const p of allProducts) {
    const cover = prodCover(p);
    if (!coverByName.has(p.name) && cover) {
      coverByName.set(p.name, cover);
    }
  }

  const targetStatuses = includePending
    ? new Set(["PENDING", "APPROVED", "SHIPPED"])
    : new Set(["APPROVED", "SHIPPED"]);

  const orderMap = new Map(
    activeOrders
      .filter((o) => targetStatuses.has(o.status))
      .map((o) => [o.id, o])
  );

  const groups = new Map<string, ProcurementGroup>();

  for (const line of allLines) {
    const order = orderMap.get(line.orderId);
    if (!order) continue;

    const prod = line.productId ? productById.get(line.productId) : undefined;
    const isStandalone = prod
      ? prod.spec.trim() === ""
      : line.spec.trim() === "";
    const resolvedPhoto = isStandalone
      ? ((prod ? prodCover(prod) : null) ?? coverByName.get(line.name) ?? null)
      : (prod?.photoKey ?? null);

    const key = JSON.stringify([
      line.productId ?? line.name,
      line.spec,
      line.supplier,
      line.costCents,
      line.costCurrency,
      line.ringSize,
      line.customSize,
      line.customColor,
    ]);

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        productId: line.productId,
        photoKey: resolvedPhoto,
        name: line.name,
        spec: line.spec,
        supplier: line.supplier,
        costCents: line.costCents,
        costCurrency: line.costCurrency,
        ringSize: line.ringSize,
        customSize: line.customSize,
        customColor: line.customColor,
        totalQty: 0,
        boughtQty: 0,
        toOrderQty: 0,
        lines: [],
      });
    }

    const group = groups.get(key)!;
    group.totalQty += line.qty;
    group.boughtQty += line.bought;
    group.toOrderQty += Math.max(0, line.qty - line.bought);
    group.lines.push({
      lineId: line.id,
      orderId: order.id,
      orderCode: order.code,
      customerName: order.customerName,
      ig: order.ig,
      qty: line.qty,
      bought: line.bought,
    });
  }

  const list = Array.from(groups.values()).sort((a, b) => {
    if (b.toOrderQty !== a.toOrderQty) return b.toOrderQty - a.toOrderQty;
    return `${a.supplier}${a.name}`.localeCompare(`${b.supplier}${b.name}`);
  });

  // Aggregate total factory cost still to order by currency (RMB/CNY, KRW, MYR)
  const costToOrderByCurrency = new Map<string, number>();
  for (const item of list) {
    if (item.toOrderQty <= 0) continue;
    const prev = costToOrderByCurrency.get(item.costCurrency) ?? 0;
    costToOrderByCurrency.set(
      item.costCurrency,
      prev + item.costCents * item.toOrderQty
    );
  }

  return {
    groups: list,
    costToOrderByCurrency: Array.from(costToOrderByCurrency.entries()).map(
      ([currency, cents]) => ({ currency, cents })
    ),
  };
}

export async function getAdminProducts() {
  await requireAdmin();
  const db = getDb();
  return db.select().from(products).orderBy(desc(products.updatedAt));
}

export async function getAdminCategories() {
  await requireAdmin();
  const db = getDb();
  return db.select().from(categories).orderBy(categories.name);
}

export async function getAdminCustomers() {
  await requireAdmin();
  const db = getDb();
  return db.select().from(customers).orderBy(desc(customers.updatedAt));
}

export async function getAdminSettings() {
  await requireAdmin();
  const db = getDb();
  const rows = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.id, "default"));
  return rows[0] ?? null;
}

export async function getAdminSecurityData() {
  const admin = await requireAdmin();
  const db = getDb();
  const passkeys = await db
    .select({
      credentialID: authenticators.credentialID,
      credentialDeviceType: authenticators.credentialDeviceType,
      credentialBackedUp: authenticators.credentialBackedUp,
      transports: authenticators.transports,
    })
    .from(authenticators)
    .where(eq(authenticators.userId, admin.id));

  return {
    email: admin.email ?? "",
    passkeys,
  };
}

export async function getOrderAuditLogs(orderId: string) {
  await requireAdmin();
  const db = getDb();
  return db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.orderId, orderId))
    .orderBy(desc(auditLogs.reviewedAt));
}
