import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";

export const userRoleEnum = pgEnum("user_role", ["CUSTOMER", "ADMIN"]);

export const orderStatusEnum = pgEnum("order_status", [
  "PENDING",
  "APPROVED",
  "SHIPPED",
  "REJECTED",
  "CANCELLED",
]);

export const shippingRegionEnum = pgEnum("shipping_region", [
  "WEST_MY",
  "EAST_MY",
]);

// --- Auth.js v5 + WebAuthn / Passkey Tables ---

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { mode: "date" }),
  image: text("image"),
  role: userRoleEnum("role").notNull().default("CUSTOMER"),
  tokenVersion: integer("token_version").notNull().default(1),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => [
    primaryKey({ columns: [account.provider, account.providerAccountId] }),
  ]
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token] })]
);

export const authenticators = pgTable(
  "authenticators",
  {
    credentialID: text("credential_id").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    providerAccountId: text("provider_account_id").notNull(),
    credentialPublicKey: text("credential_public_key").notNull(),
    counter: integer("counter").notNull(),
    credentialDeviceType: text("credential_device_type").notNull(),
    credentialBackedUp: boolean("credential_backed_up").notNull(),
    transports: text("transports"),
  },
  (authenticator) => [
    primaryKey({
      columns: [authenticator.userId, authenticator.credentialID],
    }),
  ]
);

// --- stayreal243 Jewelry Catalog & Order Book Tables ---

export const categories = pgTable("categories", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export interface CaratOption {
  label: string;
  costCents: number;
  priceCents: number;
}

export const products = pgTable("products", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  spec: text("spec").notNull(),
  supplier: text("supplier").notNull().default(""),
  category: text("category").notNull().default(""),
  salesCategory: text("sales_category").notNull().default(""),
  productNotes: text("product_notes").notNull().default(""),
  specNotes: text("spec_notes").notNull().default(""),
  /** Factory purchase cost in minor units (scaled by 100) */
  costCents: integer("cost_cents").notNull().default(0),
  /** Factory purchase currency: CNY (RMB), KRW, MYR, etc. */
  costCurrency: text("cost_currency").notNull().default("CNY"),
  /** Retail sale price in MYR sen (scaled by 100) */
  priceCents: integer("price_cents").notNull().default(0),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  productType: text("product_type").notNull().default("STANDARD"),
  caratSize: text("carat_size").notNull().default(""),
  caratOptions: jsonb("carat_options").$type<CaratOption[] | null>(),
  ringSizes: jsonb("ring_sizes").$type<string[] | null>(),
  ringOtherSize: boolean("ring_other_size").notNull().default(true),
  coverPhotoKey: text("cover_photo_key"),
  coverPhotoKeys: jsonb("cover_photo_keys").$type<string[] | null>(),
  photoKey: text("photo_key"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});

export const customers = pgTable("customers", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  ig: text("ig").notNull().default(""),
  phone: text("phone").notNull().default(""),
  address: text("address").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});

export const orders = pgTable("orders", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  code: text("code").notNull().unique(),
  /** Unguessable lookup token for guest order status/re-upload URLs */
  guestToken: text("guest_token")
    .notNull()
    .unique()
    .$defaultFn(() => crypto.randomUUID()),
  /** Salted scrypt/SHA-256 hash of email-delivered PIN for guest verification */
  guestPasscodeHash: text("guest_passcode_hash"),
  /** YYYY-MM-DD in Asia/Kuala_Lumpur */
  orderDate: text("order_date").notNull(),
  batch: text("batch").notNull().default(""),
  tracking: text("tracking").notNull().default(""),
  status: orderStatusEnum("status").notNull().default("PENDING"),
  shippingRegion: shippingRegionEnum("shipping_region")
    .notNull()
    .default("WEST_MY"),
  shippingCents: integer("shipping_cents").notNull().default(0),
  discountCents: integer("discount_cents").notNull().default(0),
  discountRate: integer("discount_rate"),
  customerId: text("customer_id").references(() => customers.id, {
    onDelete: "set null",
  }),
  customerName: text("customer_name").notNull(),
  ig: text("ig").notNull().default(""),
  phone: text("phone").notNull().default(""),
  address: text("address").notNull().default(""),
  notes: text("notes").notNull().default(""),
  customerNotes: text("customer_notes").notNull().default(""),
  /** Private Cloudflare R2 object key (never public) */
  receiptKey: text("receipt_key"),
  receiptMime: text("receipt_mime"),
  receiptSize: integer("receipt_size"),
  receiptName: text("receipt_name"),
  /** Audit fields for every status review */
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { mode: "date" }),
  deletedAt: text("deleted_at"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});

export const orderLines = pgTable("order_lines", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: text("product_id").references(() => products.id, {
    onDelete: "set null",
  }),
  name: text("name").notNull(),
  spec: text("spec").notNull(),
  supplier: text("supplier").notNull().default(""),
  salesCategory: text("sales_category").notNull().default(""),
  qty: integer("qty").notNull().default(1),
  /** Number of units already ordered from factory */
  bought: integer("bought").notNull().default(0),
  costCents: integer("cost_cents").notNull().default(0),
  costCurrency: text("cost_currency").notNull().default("CNY"),
  priceCents: integer("price_cents").notNull().default(0),
  ringSize: text("ring_size").notNull().default(""),
  customSize: text("custom_size").notNull().default(""),
  customColor: text("custom_color").notNull().default(""),
  customFeeCents: integer("custom_fee_cents").notNull().default(0),
});

export const auditLogs = pgTable("audit_logs", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orderId: text("order_id").references(() => orders.id, {
    onDelete: "set null",
  }),
  action: text("action").notNull(),
  fromStatus: text("from_status"),
  toStatus: text("to_status"),
  reviewedBy: text("reviewed_by").notNull(),
  reviewedAt: timestamp("reviewed_at", { mode: "date" }).notNull().defaultNow(),
  note: text("note").notNull().default(""),
});

export const storeSettings = pgTable("store_settings", {
  id: text("id").primaryKey().default("default"),
  brandName: text("brand_name").notNull().default("stayreal243"),
  duitnowQrKey: text("duitnow_qr_key"),
  bankName: text("bank_name").notNull().default(""),
  bankAccountNo: text("bank_account_no").notNull().default(""),
  bankAccountHolder: text("bank_account_holder").notNull().default(""),
  westShippingCents: integer("west_shipping_cents").notNull().default(0),
  eastShippingCents: integer("east_shipping_cents").notNull().default(700),
  refundPolicyText: text("refund_policy_text")
    .notNull()
    .default(
      "All orders are made-to-order / just-in-time from our partner factories and are strictly non-refundable once payment is verified."
    ),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});
