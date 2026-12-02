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
import { computeCustomerDirectoryStats } from "@/lib/customer-matching";
import {
  aggregateProcurementGroups,
  type ProcurementGroup,
} from "@/lib/procurement";

export type { ProcurementGroup };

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

  return aggregateProcurementGroups({
    activeOrders,
    allLines,
    allProducts,
    includePending,
  });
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

export async function getAdminCustomersWorkspaceData() {
  await requireAdmin();
  const db = getDb();
  const [customerRows, orderRows, lineRows] = await Promise.all([
    db.select().from(customers).orderBy(desc(customers.updatedAt)),
    db
      .select({
        id: orders.id,
        code: orders.code,
        orderDate: orders.orderDate,
        status: orders.status,
        shippingCents: orders.shippingCents,
        discountCents: orders.discountCents,
        customerId: orders.customerId,
        ig: orders.ig,
        phone: orders.phone,
        deletedAt: orders.deletedAt,
      })
      .from(orders)
      .where(isNull(orders.deletedAt)),
    db
      .select({
        orderId: orderLines.orderId,
        priceCents: orderLines.priceCents,
        qty: orderLines.qty,
        customFeeCents: orderLines.customFeeCents,
      })
      .from(orderLines),
  ]);

  return computeCustomerDirectoryStats({
    customers: customerRows,
    orders: orderRows,
    orderLines: lineRows,
  });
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
