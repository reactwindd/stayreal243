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

export interface ProcurementOrderRecord {
  id: string;
  code: string;
  status: string;
  customerName: string;
  ig: string;
}

export interface ProcurementOrderLineRecord {
  id: string;
  orderId: string;
  productId: string | null;
  name: string;
  spec: string;
  supplier: string;
  qty: number;
  bought: number;
  costCents: number;
  costCurrency: string;
  ringSize: string;
  customSize: string;
  customColor: string;
}

export interface ProcurementProductRecord {
  id: string;
  name: string;
  spec: string;
  coverPhotoKey: string | null;
  coverPhotoKeys: string[] | null;
  photoKey: string | null;
}

export function aggregateProcurementGroups(params: {
  activeOrders: ProcurementOrderRecord[];
  allLines: ProcurementOrderLineRecord[];
  allProducts: ProcurementProductRecord[];
  includePending?: boolean;
}) {
  const { activeOrders, allLines, allProducts, includePending = false } = params;

  const prodCover = (p: ProcurementProductRecord) =>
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
