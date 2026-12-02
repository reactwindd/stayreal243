import test from "node:test";
import assert from "node:assert/strict";
import { computeOrderTotalCents } from "../src/lib/format";
import {
  buildManualOrderBatchData,
  createManualOrderInputSchema,
  type ManualOrderProductSnapshot,
} from "../src/lib/manual-order";
import { aggregateProcurementGroups } from "../src/lib/procurement";

function makeFixtureProducts(): ManualOrderProductSnapshot[] {
  return [
    {
      id: "prod-ring-gold",
      name: "Moissanite Crown Ring",
      spec: "18K Gold Plated",
      supplier: "Shenzhen Factory A",
      category: "Rings",
      salesCategory: "Rings",
      productType: "RING",
      caratSize: "",
      caratOptions: [
        { label: "1ct", costCents: 12000, priceCents: 19900 },
        { label: "2ct", costCents: 18500, priceCents: 28800 },
      ],
      costCents: 12000,
      costCurrency: "CNY",
      priceCents: 19900,
    },
    {
      id: "prod-necklace",
      name: "Minimalist Pearl Pendant",
      spec: "",
      supplier: "Seoul Studio B",
      category: "Necklaces",
      salesCategory: "Necklaces",
      productType: "STANDARD",
      caratSize: "",
      caratOptions: null,
      costCents: 3500000, // KRW 35,000
      costCurrency: "KRW",
      priceCents: 15800, // MYR 158.00
    },
  ];
}

test("buildManualOrderBatchData builds one order header and multiple independent lines", () => {
  const fixtureProducts = makeFixtureProducts();
  const productMap = new Map(fixtureProducts.map((p) => [p.id, p]));

  const parsed = createManualOrderInputSchema.parse({
    customerId: "cust-1",
    customerName: "Elaine Tan",
    ig: "@elainetan",
    phone: "012-3456789",
    address: "No 8, Jalan Bukit, Kuching",
    shippingRegion: "EAST_MY",
    batch: "2026-12A",
    discountMYR: "10",
    notes: "Gift wrap",
    items: [
      {
        productId: "prod-ring-gold",
        qty: 1,
        caratLabel: "2ct",
        ringSize: "15",
        customSize: "",
        customColor: "",
        customFeeMYR: "0",
      },
      {
        productId: "prod-necklace",
        qty: 2,
        caratLabel: "",
        ringSize: "",
        customSize: "45cm chain",
        customColor: "Rose Gold",
        customFeeMYR: "15",
      },
    ],
  });

  const batch = buildManualOrderBatchData({
    orderId: "order-multi-1",
    code: "SR-261202-ABCD",
    orderDate: "2026-12-02",
    reviewedBy: "admin-1",
    reviewedAt: new Date("2026-12-02T02:00:00Z"),
    parsed,
    productMap,
  });

  assert.equal(batch.orderValues.id, "order-multi-1");
  assert.equal(batch.orderValues.shippingCents, 700);
  assert.equal(batch.orderValues.discountCents, 1000);
  assert.equal(batch.orderLineValues.length, 2);

  const [ringLine, necklaceLine] = batch.orderLineValues;
  assert.equal(ringLine.orderId, "order-multi-1");
  assert.equal(ringLine.spec, "2ct · 18K Gold Plated");
  assert.equal(ringLine.priceCents, 28800);
  assert.equal(ringLine.costCents, 18500);
  assert.equal(ringLine.costCurrency, "CNY");
  assert.equal(ringLine.ringSize, "15");

  assert.equal(necklaceLine.orderId, "order-multi-1");
  assert.equal(necklaceLine.spec, "");
  assert.equal(necklaceLine.qty, 2);
  assert.equal(necklaceLine.customSize, "45cm chain");
  assert.equal(necklaceLine.customColor, "Rose Gold");
  assert.equal(necklaceLine.customFeeCents, 1500);
  assert.equal(necklaceLine.costCurrency, "KRW");

  const computedTotal = computeOrderTotalCents({
    shippingCents: batch.orderValues.shippingCents,
    discountCents: batch.orderValues.discountCents,
    lines: batch.orderLineValues,
  });
  // (28800*1 + 0) + (15800*2 + 1500) + 700 - 1000 = 61600 sen (RM 616.00)
  assert.equal(computedTotal, 61600);
});

test("coalesces structurally identical lines while keeping distinct sizes/carats separate", () => {
  const fixtureProducts = makeFixtureProducts();
  const productMap = new Map(fixtureProducts.map((p) => [p.id, p]));

  const parsed = createManualOrderInputSchema.parse({
    customerName: "Wei Ming",
    ig: "",
    phone: "011-2233445",
    address: "KL",
    shippingRegion: "WEST_MY",
    batch: "",
    discountMYR: "0",
    notes: "",
    items: [
      { productId: "prod-ring-gold", qty: 1, caratLabel: "1ct", ringSize: "13" },
      { productId: "prod-ring-gold", qty: 2, caratLabel: "1ct", ringSize: "13" },
      { productId: "prod-ring-gold", qty: 1, caratLabel: "1ct", ringSize: "16" },
      { productId: "prod-ring-gold", qty: 1, caratLabel: "2ct", ringSize: "13" },
    ],
  });

  const batch = buildManualOrderBatchData({
    orderId: "order-coalesce",
    code: "SR-261202-COAL",
    orderDate: "2026-12-02",
    reviewedBy: "admin-1",
    reviewedAt: new Date("2026-12-02T02:00:00Z"),
    parsed,
    productMap,
  });

  assert.equal(batch.orderLineValues.length, 3);
  assert.equal(batch.orderLineValues[0].ringSize, "13");
  assert.equal(batch.orderLineValues[0].qty, 3);
  assert.equal(batch.orderLineValues[1].ringSize, "16");
  assert.equal(batch.orderLineValues[1].qty, 1);
  assert.equal(batch.orderLineValues[2].spec, "2ct · 18K Gold Plated");
  assert.equal(batch.orderLineValues[2].qty, 1);
});

test("rejects invalid product IDs, empty items, and invalid carat options", () => {
  const fixtureProducts = makeFixtureProducts();
  const productMap = new Map(fixtureProducts.map((p) => [p.id, p]));

  assert.throws(() =>
    createManualOrderInputSchema.parse({
      customerName: "Test",
      ig: "",
      phone: "",
      address: "",
      shippingRegion: "WEST_MY",
      batch: "",
      discountMYR: "0",
      notes: "",
      items: [],
    })
  );

  const missingProdParsed = createManualOrderInputSchema.parse({
    customerName: "Test",
    ig: "",
    phone: "",
    address: "",
    shippingRegion: "WEST_MY",
    batch: "",
    discountMYR: "0",
    notes: "",
    items: [{ productId: "non-existent", qty: 1 }],
  });

  assert.throws(
    () =>
      buildManualOrderBatchData({
        orderId: "o-err-1",
        code: "SR-ERR-1",
        orderDate: "2026-12-02",
        reviewedBy: "admin-1",
        reviewedAt: new Date(),
        parsed: missingProdParsed,
        productMap,
      }),
    /not found/
  );

  const badCaratParsed = createManualOrderInputSchema.parse({
    customerName: "Test",
    ig: "",
    phone: "",
    address: "",
    shippingRegion: "WEST_MY",
    batch: "",
    discountMYR: "0",
    notes: "",
    items: [{ productId: "prod-ring-gold", qty: 1, caratLabel: "99ct" }],
  });

  assert.throws(
    () =>
      buildManualOrderBatchData({
        orderId: "o-err-2",
        code: "SR-ERR-2",
        orderDate: "2026-12-02",
        reviewedBy: "admin-1",
        reviewedAt: new Date(),
        parsed: badCaratParsed,
        productMap,
      }),
    /Invalid carat option/
  );
});

test("order lines remain structurally independent from later catalog edits", () => {
  const fixtureProducts = makeFixtureProducts();
  const productMap = new Map(fixtureProducts.map((p) => [p.id, p]));

  const parsed = createManualOrderInputSchema.parse({
    customerName: "Aina",
    ig: "",
    phone: "",
    address: "",
    shippingRegion: "WEST_MY",
    batch: "",
    discountMYR: "0",
    notes: "",
    items: [{ productId: "prod-necklace", qty: 1 }],
  });

  const batch = buildManualOrderBatchData({
    orderId: "o-indep",
    code: "SR-INDEP",
    orderDate: "2026-12-02",
    reviewedBy: "admin-1",
    reviewedAt: new Date(),
    parsed,
    productMap,
  });

  fixtureProducts[1].priceCents = 99999;
  fixtureProducts[1].name = "Renamed Product";
  assert.equal(batch.orderLineValues[0].priceCents, 15800);
  assert.equal(batch.orderLineValues[0].name, "Minimalist Pearl Pendant");
});

test("multi-item manual order lines flow accurately into Factory Ordering List", () => {
  const fixtureProducts = makeFixtureProducts();
  const productMap = new Map(fixtureProducts.map((p) => [p.id, p]));

  const parsed = createManualOrderInputSchema.parse({
    customerName: "Elaine Tan",
    ig: "@elainetan",
    phone: "012-3456789",
    address: "KL",
    shippingRegion: "WEST_MY",
    batch: "2026-12A",
    discountMYR: "0",
    notes: "",
    items: [
      { productId: "prod-ring-gold", qty: 2, caratLabel: "1ct", ringSize: "14" },
      { productId: "prod-necklace", qty: 1 },
    ],
  });

  const batch = buildManualOrderBatchData({
    orderId: "order-proc-1",
    code: "SR-PROC-1",
    orderDate: "2026-12-02",
    reviewedBy: "admin-1",
    reviewedAt: new Date(),
    parsed,
    productMap,
  });

  const catalogStub = fixtureProducts.map((p) => ({
    id: p.id,
    name: p.name,
    spec: p.spec,
    coverPhotoKey: `products/${p.id}-cover.jpg`,
    coverPhotoKeys: [`products/${p.id}-cover.jpg`],
    photoKey: p.spec ? `products/${p.id}-variant.jpg` : null,
  }));

  // PENDING order is excluded by default (Approved Only)
  const pendingDefault = aggregateProcurementGroups({
    activeOrders: [
      {
        id: batch.orderValues.id,
        code: batch.orderValues.code,
        status: "PENDING",
        customerName: batch.orderValues.customerName,
        ig: batch.orderValues.ig,
      },
    ],
    allLines: batch.orderLineValues,
    allProducts: catalogStub,
    includePending: false,
  });
  assert.equal(pendingDefault.groups.length, 0);

  // PENDING order is included when includePending=true, or once APPROVED
  const approvedProcurement = aggregateProcurementGroups({
    activeOrders: [
      {
        id: batch.orderValues.id,
        code: batch.orderValues.code,
        status: "APPROVED",
        customerName: batch.orderValues.customerName,
        ig: batch.orderValues.ig,
      },
    ],
    allLines: batch.orderLineValues,
    allProducts: catalogStub,
    includePending: false,
  });

  assert.equal(approvedProcurement.groups.length, 2);
  const ringGroup = approvedProcurement.groups.find(
    (g) => g.productId === "prod-ring-gold"
  );
  const necklaceGroup = approvedProcurement.groups.find(
    (g) => g.productId === "prod-necklace"
  );

  assert.ok(ringGroup);
  assert.equal(ringGroup.totalQty, 2);
  assert.equal(ringGroup.toOrderQty, 2);
  assert.equal(ringGroup.ringSize, "14");
  assert.equal(ringGroup.photoKey, "products/prod-ring-gold-variant.jpg");
  assert.equal(ringGroup.lines[0].orderCode, "SR-PROC-1");

  assert.ok(necklaceGroup);
  assert.equal(necklaceGroup.totalQty, 1);
  assert.equal(necklaceGroup.toOrderQty, 1);
  assert.equal(necklaceGroup.photoKey, "products/prod-necklace-cover.jpg");

  // Multi-currency remaining factory cost tracks CNY and KRW separately
  const byCurrency = new Map(
    approvedProcurement.costToOrderByCurrency.map((c) => [c.currency, c.cents])
  );
  assert.equal(byCurrency.get("CNY"), 24000); // 2 * 12000
  assert.equal(byCurrency.get("KRW"), 3500000); // 1 * 3500000

  // Marking one line bought inside a multi-item order keeps the other line remaining
  const partialLines = batch.orderLineValues.map((l) =>
    l.productId === "prod-ring-gold" ? { ...l, bought: l.qty } : l
  );
  const afterPartialOrder = aggregateProcurementGroups({
    activeOrders: [
      {
        id: batch.orderValues.id,
        code: batch.orderValues.code,
        status: "APPROVED",
        customerName: batch.orderValues.customerName,
        ig: batch.orderValues.ig,
      },
    ],
    allLines: partialLines,
    allProducts: catalogStub,
  });
  const afterByCurrency = new Map(
    afterPartialOrder.costToOrderByCurrency.map((c) => [c.currency, c.cents])
  );
  assert.equal(afterByCurrency.get("CNY"), undefined);
  assert.equal(afterByCurrency.get("KRW"), 3500000);
});

test("variant items without a dedicated variant photo fall back to parent cover photo", () => {
  const result = aggregateProcurementGroups({
    activeOrders: [
      {
        id: "ord-fallback",
        code: "SR-FALLBACK",
        status: "APPROVED",
        customerName: "Mei",
        ig: "@mei",
      },
    ],
    allLines: [
      {
        id: "line-silver-var",
        orderId: "ord-fallback",
        productId: "prod-silver",
        name: "Classic Solitaire",
        spec: "925 Silver",
        supplier: "Factory A",
        qty: 1,
        bought: 0,
        costCents: 8000,
        costCurrency: "CNY",
        ringSize: "13",
        customSize: "",
        customColor: "",
      },
    ],
    allProducts: [
      {
        id: "prod-silver",
        name: "Classic Solitaire",
        spec: "925 Silver",
        coverPhotoKey: "products/parent-solitaire-cover.jpg",
        coverPhotoKeys: ["products/parent-solitaire-cover.jpg"],
        photoKey: null,
      },
    ],
  });

  assert.equal(result.groups.length, 1);
  assert.equal(
    result.groups[0].photoKey,
    "products/parent-solitaire-cover.jpg"
  );
});
