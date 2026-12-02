import test from "node:test";
import assert from "node:assert/strict";
import {
  computeCustomerDirectoryStats,
  findMatchingCustomer,
  normalizeInstagramHandle,
  normalizePhoneDigits,
  planCustomerMigrationFromOrders,
  resolveCustomerForOrder,
} from "../src/lib/customer-matching";

test("normalizes Instagram handles and Malaysian phone numbers", () => {
  assert.equal(normalizeInstagramHandle("  @Elaine.Tan "), "elaine.tan");
  assert.equal(
    normalizeInstagramHandle("https://www.instagram.com/StayReal.Jewels/?hl=en"),
    "stayreal.jewels"
  );
  assert.equal(normalizePhoneDigits("012-345 6789"), "60123456789");
  assert.equal(normalizePhoneDigits("+60 12 345-6789"), "60123456789");
  assert.equal(normalizePhoneDigits("123"), "");
});

test("resolveCustomerForOrder matches IG first, falls back to phone, and enriches blank fields", () => {
  const existing = [
    {
      id: "c-ig",
      name: "Elaine Tan",
      ig: "elainetan",
      phone: "",
      address: "",
    },
    {
      id: "c-wa",
      name: "Wei Ming",
      ig: "",
      phone: "011-9988776",
      address: "Petaling Jaya",
    },
  ];

  // Match by @IG even when typed in uppercase with @, and patch missing phone/address
  const igRes = resolveCustomerForOrder({
    customerName: "Elaine",
    ig: "@ElaineTan",
    phone: "012-3456789",
    address: "KLCC",
    existingCustomers: existing,
  });
  assert.equal(igRes.matchedCustomerId, "c-ig");
  assert.equal(igRes.newCustomer, null);
  assert.deepEqual(igRes.patch, {
    customerId: "c-ig",
    phone: "012-3456789",
    address: "KLCC",
  });

  // Match WhatsApp customer by normalized +60 phone when IG is empty or newly added
  const waRes = resolveCustomerForOrder({
    customerName: "Wei Ming",
    ig: "@weiming_my",
    phone: "+60119988776",
    address: "Another address (should not overwrite)",
    existingCustomers: existing,
  });
  assert.equal(waRes.matchedCustomerId, "c-wa");
  assert.deepEqual(waRes.patch, {
    customerId: "c-wa",
    ig: "weiming_my",
  });

  // Name-only order with no IG or phone does not create polluting profile
  const anonRes = resolveCustomerForOrder({
    customerName: "Walk-in",
    ig: "",
    phone: "",
    address: "",
    existingCustomers: existing,
  });
  assert.equal(anonRes.matchedCustomerId, null);
  assert.equal(anonRes.newCustomer, null);
});

test("planCustomerMigrationFromOrders idempotently backfills recent unlinked orders", () => {
  let seq = 1;
  const plan = planCustomerMigrationFromOrders({
    existingCustomers: [
      {
        id: "cust-existing",
        name: "Aina",
        ig: "aina.kl",
        phone: "",
        address: "",
      },
    ],
    orders: [
      {
        id: "o-1",
        code: "SR-1",
        orderDate: "2026-11-20",
        customerId: null,
        customerName: "Aina",
        ig: "@Aina.KL",
        phone: "013-2223344",
        address: "Shah Alam",
        deletedAt: null,
      },
      {
        id: "o-2",
        code: "SR-2",
        orderDate: "2026-11-28",
        customerId: null,
        customerName: "Chloe Lim",
        ig: "@chloe_lim",
        phone: "019-8887766",
        address: "Latest Address Penang",
        deletedAt: null,
      },
      {
        id: "o-3",
        code: "SR-3",
        orderDate: "2026-11-10",
        customerId: null,
        customerName: "Chloe",
        ig: "chloe_lim",
        phone: "",
        address: "Old Address",
        deletedAt: null,
      },
      {
        id: "o-deleted",
        code: "SR-DEL",
        orderDate: "2026-11-29",
        customerId: null,
        customerName: "Ghost",
        ig: "@ghost",
        phone: "",
        address: "",
        deletedAt: "2026-11-30",
      },
      {
        id: "o-anon",
        code: "SR-ANON",
        orderDate: "2026-11-25",
        customerId: null,
        customerName: "Cash Buyer",
        ig: "",
        phone: "",
        address: "",
        deletedAt: null,
      },
    ],
    generateId: () => `new-cust-${seq++}`,
  });

  // Chloe should create ONLY 1 customer using latest address from o-2
  assert.equal(plan.createdCustomers.length, 1);
  assert.equal(plan.createdCustomers[0].ig, "chloe_lim");
  assert.equal(plan.createdCustomers[0].address, "Latest Address Penang");

  // Aina's existing profile should be patched with phone & address from o-1
  assert.equal(plan.customerPatches.length, 1);
  assert.deepEqual(plan.customerPatches[0], {
    customerId: "cust-existing",
    phone: "013-2223344",
    address: "Shah Alam",
  });

  // All 3 identifiable active unlinked orders link cleanly; deleted & anonymous skipped
  assert.equal(plan.orderLinks.length, 3);
  assert.equal(plan.skippedNoIdentifier, 1);

  // Repeat buyer lookup matches created customer
  assert.ok(
    findMatchingCustomer(
      { ig: "@CHLOE_LIM", phone: "" },
      plan.createdCustomers
    )
  );
});

test("computeCustomerDirectoryStats aggregates order count, paid spend, and unlinked count", () => {
  const stats = computeCustomerDirectoryStats({
    customers: [
      {
        id: "c-1",
        name: "Chloe Lim",
        ig: "chloe_lim",
        phone: "019-8887766",
        address: "Penang",
        notes: "",
      },
    ],
    orders: [
      {
        id: "ord-a",
        code: "SR-A",
        orderDate: "2026-12-01",
        status: "SHIPPED",
        shippingCents: 0,
        discountCents: 0,
        customerId: "c-1",
        ig: "chloe_lim",
        phone: "",
        deletedAt: null,
      },
      {
        id: "ord-b",
        code: "SR-B",
        orderDate: "2026-12-02",
        status: "PENDING",
        shippingCents: 700,
        discountCents: 0,
        customerId: "c-1",
        ig: "chloe_lim",
        phone: "",
        deletedAt: null,
      },
      {
        id: "ord-c",
        code: "SR-C",
        orderDate: "2026-12-02",
        status: "APPROVED",
        shippingCents: 0,
        discountCents: 0,
        customerId: null,
        ig: "@unlinked_user",
        phone: "",
        deletedAt: null,
      },
    ],
    orderLines: [
      { orderId: "ord-a", priceCents: 20000, qty: 1, customFeeCents: 0 },
      { orderId: "ord-b", priceCents: 15000, qty: 1, customFeeCents: 0 },
      { orderId: "ord-c", priceCents: 10000, qty: 1, customFeeCents: 0 },
    ],
  });

  assert.equal(stats.unlinkedOrderCount, 1);
  assert.equal(stats.customers[0].orderCount, 2);
  assert.equal(stats.customers[0].paidSpentCents, 20000);
  assert.equal(stats.customers[0].lastOrderDate, "2026-12-02");
  assert.equal(stats.customers[0].recentOrders.length, 2);
});
