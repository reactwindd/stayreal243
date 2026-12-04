# Backend Reference

This document details the server-side architecture, PostgreSQL schema, authentication pipeline, Cloudflare R2 storage layer, HTTP Route Handlers, Server Actions, and rate-limiting implementation for `stayreal243`.

---

## Database Connection & Runtime

Database access is configured in [`src/db/index.ts`](../src/db/index.ts) using `@neondatabase/serverless` over HTTP (`drizzle-orm/neon-http`) and lazily cached via `getDb()`:

- **Driver**: `neon(process.env.DATABASE_URL)` + `drizzle(sql, { schema })`
- **Lazy Initialization**: `getDb()` throws `"DATABASE_URL is not configured."` only when invoked without `DATABASE_URL`, allowing Next.js build-time module evaluation to proceed cleanly.
- **Transactional Batching**: Because `neon-http` executes over HTTP, multi-statement atomic mutations use `db.batch([...])` (for example, updating an order status and inserting an `audit_logs` row together).
- **Schema Config**: [`drizzle.config.ts`](../drizzle.config.ts) points `drizzle-kit` at `./src/db/schema.ts` and outputs SQL snapshots/migrations to `./drizzle`.

---

## Database Schema & ER Diagram

Defined in [`src/db/schema.ts`](../src/db/schema.ts), the database contains **3 PostgreSQL enums** and **11 tables** split between Auth.js v5 / WebAuthn identity and the `stayreal243` commerce domain.

```mermaid
erDiagram
    users ||--o{ accounts : has
    users ||--o{ sessions : has
    users ||--o{ authenticators : registers

    customers ||--o{ orders : places
    orders ||--|{ order_lines : contains
    orders ||--o{ audit_logs : records
    products ||--o{ order_lines : snapshots

    categories {
        text id PK
        text name UK
        text slug UK
        text description
        timestamp created_at
    }

    products {
        text id PK
        text name
        text spec
        text supplier
        text category
        text sales_category
        integer cost_cents
        text cost_currency
        integer price_cents
        boolean active
        integer sort_order
        text product_type
        text carat_size
        jsonb carat_options
        jsonb ring_sizes
        boolean ring_other_size
        text cover_photo_key
        jsonb cover_photo_keys
        text photo_key
    }

    customers {
        text id PK
        text name
        text ig
        text phone
        text address
        text notes
    }

    orders {
        text id PK
        text code UK
        text guest_token UK
        text guest_passcode_hash
        text order_date
        text batch
        text tracking
        order_status status
        shipping_region shipping_region
        integer shipping_cents
        integer discount_cents
        integer discount_rate
        text customer_id FK
        text receipt_key
        text reviewed_by
        timestamp reviewed_at
        text deleted_at
    }

    order_lines {
        text id PK
        text order_id FK
        text product_id FK
        text name
        text spec
        text supplier
        integer qty
        integer bought
        integer cost_cents
        text cost_currency
        integer price_cents
        text ring_size
        text custom_size
        text custom_color
        integer custom_fee_cents
    }

    audit_logs {
        text id PK
        text order_id FK
        text action
        text from_status
        text to_status
        text reviewed_by
        timestamp reviewed_at
        text note
    }
```

### Monetary & Temporal Conventions

- **Minor Units (`*Cents`)**: All currency amounts are stored as integer minor units scaled by `100` (`MYR` sen, `CNY` fen; for `KRW`, `formatCost()` renders `cents / 100` with `0` decimal places).
- **Order Dates (`order_date`)**: Stored as `YYYY-MM-DD` strings in `Asia/Kuala_Lumpur` (`todayMY()` in [`src/lib/format.ts`](../src/lib/format.ts)).
- **Soft Deletion (`deleted_at`)**: Orders are soft-deleted by setting `deleted_at` to `todayMY()` rather than `DELETE`, preserving `order_lines` and `audit_logs` referential history.

### PostgreSQL Enums

| Enum | Values | Usage |
| :--- | :--- | :--- |
| `user_role` | `CUSTOMER`, `ADMIN` | User privilege level in `users.role` (default `CUSTOMER`) |
| `order_status` | `PENDING`, `APPROVED`, `SHIPPED`, `REJECTED`, `CANCELLED` | Order lifecycle state in `orders.status` |
| `shipping_region` | `WEST_MY`, `EAST_MY` | Malaysia shipping zone in `orders.shipping_region` |

### Table Reference

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `users` | Auth.js users | `id` (UUID PK), `email` (unique), `role` (`user_role`), `token_version` (`integer`, default `1`) |
| `accounts` | Auth.js linked accounts | Composite PK `(provider, provider_account_id)`, `user_id` FK -> `users.id` (`CASCADE`) |
| `sessions` | Auth.js database sessions table (required by adapter) | `session_token` PK, `user_id` FK -> `users.id` (`CASCADE`), `expires` |
| `verification_tokens` | Auth.js verification tokens | Composite PK `(identifier, token)` |
| `authenticators` | WebAuthn Passkey credentials | Composite PK `(user_id, credential_id)`, unique `credential_id`, `credential_public_key`, `counter`, `credential_device_type`, `credential_backed_up`, `transports` |
| `categories` | Product filter categories | `id` PK, unique `name`, unique `slug`, `description` |
| `products` | Catalog items & variants | `name`, `spec`, `sort_order`, `product_type` (`STANDARD` / `RING`), `carat_size`, `carat_options` (`CaratOption[]` JSONB), `ring_sizes` (`string[]` JSONB), `ring_other_size`, `cost_cents`, `cost_currency`, `price_cents`, `active`, `cover_photo_key`, `cover_photo_keys` (`string[]` JSONB), `photo_key` |
| `customers` | Buyer CRM profiles | `id` PK, `name`, `ig`, `phone`, `address`, `notes` |
| `orders` | Order headers & receipt metadata | `id` PK, unique `code` (`SR-YYMMDD-XXXX`), unique `guest_token`, `guest_passcode_hash`, `order_date`, `batch`, `tracking`, `status`, `shipping_region`, `shipping_cents`, `discount_cents`, `discount_rate`, `customer_id` FK -> `customers.id` (`SET NULL`), `receipt_key`, `receipt_mime`, `receipt_size`, `receipt_name`, `reviewed_by`, `reviewed_at`, `deleted_at` |
| `order_lines` | Snapshotted line items & procurement progress | `id` PK, `order_id` FK -> `orders.id` (`CASCADE`), `product_id` FK -> `products.id` (`SET NULL`), `qty`, `bought`, `cost_cents`, `cost_currency`, `price_cents`, `ring_size`, `custom_size`, `custom_color`, `custom_fee_cents` |
| `audit_logs` | Immutable admin action trail | `id` PK, `order_id` FK -> `orders.id` (`SET NULL`), `action`, `from_status`, `to_status`, `reviewed_by`, `reviewed_at`, `note` |
| `store_settings` | Singleton store config (`id = 'default'`) | `brand_name`, `duitnow_qr_key`, `bank_name`, `bank_account_no`, `bank_account_holder`, `west_shipping_cents` (default `0`), `east_shipping_cents` (default `700`), `refund_policy_text`, `updated_by` |

> [!NOTE]
> `drizzle/0000_slow_morbius.sql` reflects the initial schema generation. Subsequent columns added in [`src/db/schema.ts`](../src/db/schema.ts) (`users.token_version`, `products.sort_order`, `products.product_type`, `products.carat_size`, `products.carat_options`, `products.cover_photo_key`, `products.cover_photo_keys`) are synchronized via `npm run db:push` or `npm run db:generate`.

---

## Authentication, Passkeys & Dual-Layer RBAC

Authentication is split across an Edge-safe config ([`src/auth.config.ts`](../src/auth.config.ts)) and a Node runtime config ([`src/auth.ts`](../src/auth.ts)).

```mermaid
sequenceDiagram
    participant Browser
    participant MW as Edge Middleware<br/>(src/middleware.ts)
    participant Auth as Auth.js v5 + WebAuthn<br/>(src/auth.ts)
    participant Guard as requireAdmin()<br/>(src/lib/admin-guard.ts)
    participant DB as Neon PostgreSQL

    Browser->>MW: Request /admin or /api/admin/*
    MW->>MW: Verify JWT session & role === "ADMIN"
    alt Missing or non-ADMIN role
        MW-->>Browser: Redirect /admin/login (pages) or 403 JSON (API)
    else Valid ADMIN JWT
        MW->>Guard: Forward to Server Component / Action / Route
        Guard->>Auth: auth()
        Guard->>DB: SELECT token_version FROM users WHERE id = session.user.id
        alt tokenVersion mismatch or missing user
            Guard-->>Browser: Throw AdminUnauthorizedError (403 / error boundary)
        else Token version matches
            Guard-->>Browser: Proceed with admin.id
        end
    end
```

### Key Auth Mechanics

- **Email Allowlist (`ADMIN_ALLOWED_EMAILS`)**: `resolveRoleForEmail()` in [`src/auth.config.ts`](../src/auth.config.ts) parses comma-separated emails (trimmed, lowercased) and returns `"ADMIN"` if matched or `"CUSTOMER"` otherwise. The `signIn` callback rejects any user whose resolved role is not `"ADMIN"`.
- **WebAuthn Passkeys**: Enabled in [`src/auth.ts`](../src/auth.ts) with `providers: [Passkey]`, `experimental: { enableWebAuthn: true }`, and `DrizzleAdapter` bound to `users`, `accounts`, `sessions`, and `authenticators`.
- **JWT Strategy & `tokenVersion`**:
  - Sessions use `strategy: "jwt"`.
  - On sign-in, `jwt()` loads `users.tokenVersion` from PostgreSQL into the token.
  - `requireAdmin()` re-queries `users.tokenVersion` on every privileged Server Component query, Server Action, and `/api/admin/*` route.
  - Calling `revokeAllSessionsAction()` atomically increments `users.token_version` (`sql`${users.tokenVersion} + 1``) and signs out, immediately invalidating all existing admin JWT cookies across every device.
- **Passkey Revocation**: `revokePasskeyAction(credentialId)` deletes a specific authenticator scoped strictly to `(credentialID, userId = admin.id)`.

---

## Cloudflare R2 Storage & Media Pipeline

[`src/lib/r2.ts`](../src/lib/r2.ts) manages private object storage using the AWS SDK S3 v3 client targeting `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com` (`region: "auto"`).

### Security & Validation Controls

- **Size Limit**: `MAX_RECEIPT_BYTES = 5 * 1024 * 1024` (5 MB) enforced for both receipts and product images.
- **Magic-Byte Inspection (`validateReceiptBytes`)**: Validates binary signatures rather than trusting filenames or `Content-Type` headers:
  - `image/jpeg`: `FF D8 FF`
  - `image/png`: `89 50 4E 47`
  - `application/pdf`: `25 50 44 46` (`%PDF`)
  - `image/webp`: `RIFF` at bytes `0..3` and `WEBP` at bytes `8..11`
- **Object Key Namespaces**:
  - Receipts: `receipts/${orderId}/${crypto.randomUUID()}.${ext}` (`jpg` | `png` | `pdf`), uploaded with `ContentDisposition: "inline"`.
  - Product photos: `products/${crypto.randomUUID()}.${ext}` (`jpg` | `png` | `webp`).
- **Pre-Signed URL Bounds**: `getReceiptPresignedUrl(key, expiresInSeconds)` clamps expiry between `60` and `MAX_PRESIGNED_EXPIRY_SECONDS` (`900` seconds / 15 minutes).
- **Direct Byte Streaming for OG**: `getR2ObjectBytes(key)` streams raw object bytes from R2 for `/api/products/og/[id]`, avoiding 302 redirects that social link unfurlers may fail to follow.

---

## HTTP API Route Handlers

| Endpoint | Method | Auth | Rate Limit | Behavior & Contract |
| :--- | :--- | :--- | :--- | :--- |
| `/api/auth/[...nextauth]` | `GET` | Public | `120` req / `60s` / IP (`auth-get`) | Delegates to Auth.js v5 `handlers.GET` (CSRF, session, WebAuthn options) |
| `/api/auth/[...nextauth]` | `POST` | Public | `25` req / `60s` / IP (`auth-post`) | Delegates to Auth.js v5 `handlers.POST` (Passkey registration/assertion, sign-out) |
| `/api/store/cart-sync` | `POST` | Public | `45` req / `60s` / IP (`cart-sync`) | Accepts `{ productIds: string[] }` (max 50). Returns `{ items }` keyed by ID; inactive products return `{ id, active: false }`, active products return sanitized price/carat/photo fields (no cost/supplier fields). |
| `/api/products/photo` | `GET` | Public | `120` req / `60s` / IP (`product-photo`) | Accepts `?key=products/<uuid>.(jpg\|png\|webp)`. Verifies key belongs to an `active = true` product (`coverPhotoKey`, `photoKey`, or `coverPhotoKeys` JSONB `@>` containment), then returns a `307` redirect to a 15-min R2 pre-signed URL (`Cache-Control: public, max-age=300`). |
| `/api/products/og/[id]` | `GET` | Public | `120` req / `60s` / IP (`product-og`) | Resolves first available photo across the active product or its active same-name siblings and streams bytes directly with `Cache-Control: public, max-age=3600, s-maxage=3600`. |
| `/api/admin/products/photo` | `GET` | Dual RBAC (`ADMIN`) | — | Validates `?key=products/<uuid>.(jpg\|png\|webp)` and redirects to a 15-min R2 pre-signed URL (allows previewing inactive/draft product images in admin). |
| `/api/admin/products/photo` | `POST` | Dual RBAC (`ADMIN`) | — | `multipart/form-data` (`file`, optional `productId`, `field = "cover" \| "variant"`). Validates MIME + magic bytes, uploads to `products/`, optionally updates `products.cover_photo_key` or `photo_key`, returns `{ ok: true, key }`. |
| `/api/admin/receipts/upload` | `POST` | Dual RBAC (`ADMIN`) | — | `multipart/form-data` (`orderId`, `file`). Verifies non-deleted order exists, uploads validated JPG/PNG/PDF to `receipts/<orderId>/`, atomically updates `orders.receipt_*` and writes `UPLOAD_RECEIPT` to `audit_logs` via `db.batch()`. |
| `/api/admin/receipts/[orderId]` | `GET` | Dual RBAC (`ADMIN`) | — | Fetches `orders.receiptKey` and returns `{ url, mime, name, expiresInSeconds: 900 }` (or `404` / `503` if missing or R2 unconfigured). |

---

## Server Actions & Query Modules

### Admin Server Actions (`src/app/admin/actions.ts`)

Every Server Action (except `adminSignOutAction`) begins with `await requireAdmin()` and validates inputs with `zod` before mutating PostgreSQL and revalidating affected Next.js routes.

| Action | Purpose & Key Guarantees |
| :--- | :--- |
| `adminSignOutAction` | Calls Auth.js `signOut({ redirectTo: "/admin/login" })`. |
| `createManualOrderAction` | Validates up to 50 items, resolves customer identity (`resolveCustomerForOrder`), snapshots line prices/costs, coalesces identical lines, writes customer + order + lines + `CREATE_ORDER` audit log in `db.batch()`. Returns `{ orderId, code }`. |
| `reviewOrderStatusAction` | Updates `orders.status`, optional `tracking`, `reviewedBy`, `reviewedAt`, and inserts `STATUS_<NEXT>` audit log atomically via `db.batch()`. |
| `softDeleteOrderAction` | Sets `orders.deletedAt = todayMY()` and appends `SOFT_DELETE_ORDER` audit log atomically via `db.batch()`. |
| `updateProcurementBoughtAction` | Clamps `bought` to `[0, line.qty]` for a single `order_lines` row. |
| `updateProcurementBatchAction` | Batch-updates up to 200 `order_lines` rows using `LEAST(bought, order_lines.qty)` inside `db.batch()`. |
| `createProductWithVariantsAction` | Creates a new product group (enforcing unique `name` and at least one parent cover photo), auto-creating missing `categories`, inserting either multi-variant rows or one standalone blank-spec row. |
| `updateProductGroupMetaAction` | Updates shared group metadata (`name`, `category`, `productType`, `productNotes`, `coverPhotoKey`/`coverPhotoKeys`) across all rows with `previousName`, optionally updating standalone SKU pricing/sizes in `db.batch()`. |
| `upsertProductAction` | Creates or updates a single variant row; handles `promoteStandaloneSpec` when converting a standalone product into a multi-variant group. |
| `reorderProductVariantsAction` | Updates `sort_order` across up to 100 variant IDs in `db.batch()`. |
| `deleteProductAction` / `deleteProductGroupAction` | Hard-deletes a single variant row or all variant rows sharing `name` (existing `order_lines` keep snapshots and set `product_id = NULL`). |
| `createCategoryAction` / `updateCategoryAction` / `deleteCategoryAction` | CRUD on `categories` with Unicode/CJK-safe slug generation (`[a-z0-9\u4e00-\u9fa5]+`). |
| `upsertCustomerAction` / `deleteCustomerAction` | CRUD on `customers` enforcing unique normalized Instagram handles and unique phone numbers for non-IG profiles. |
| `migrateCustomersFromOrdersAction` | Runs `planCustomerMigrationFromOrders()` and executes all customer inserts, field backfills, order links, and `MIGRATE_CUSTOMERS_FROM_ORDERS` audit log in `db.batch()`. |
| `updateStoreSettingsAction` | Upserts the singleton `store_settings` row (`id = "default"`). |
| `revokePasskeyAction` / `revokeAllSessionsAction` | Deletes an authenticator owned by `admin.id`, or increments `users.token_version` and signs out globally. |
| `importLegacyRecordsBatchAction` / `importLegacyBackupAction` | Imports legacy `jewelry-order-book` (schema `1`) JSON exports, mapping Chinese statuses (`待付款` -> `PENDING`, `已付款` -> `APPROVED`, `已发货` -> `SHIPPED`, `已取消` -> `CANCELLED`), decoding base64 receipt attachments into R2 (`importLegacyBackupAction`), and using `.onConflictDoNothing()` for idempotency. |

### Read Query Modules

- **`src/lib/admin-queries.ts`**: All exports call `await requireAdmin()`.
  - `getAdminOverviewData()`: Computes KPIs (`pendingApprovals`, `ordersToShip`, `totalRevenueCents`, `itemsToOrderFactory`) and enriched active orders with line items and resolved thumbnails.
  - `getFactoryProcurementData(includePending)`: Runs `aggregateProcurementGroups()` across non-deleted orders.
  - `getAdminCustomersWorkspaceData()`: Runs `computeCustomerDirectoryStats()` to compute per-customer `orderCount`, `paidSpentCents` (`APPROVED` + `SHIPPED`), `lastOrderDate`, last 3 `recentOrders`, and `unlinkedOrderCount`.
  - `getAdminProducts()`, `getAdminCategories()`, `getAdminCustomers()`, `getAdminSettings()`, `getAdminSecurityData()`, `getOrderAuditLogs(orderId)`.
- **`src/lib/store-queries.ts`**: Public unauthenticated queries returning only `active = true` products and stripped `PublicProduct` / `PublicVariant` / `PublicCaratOption` DTOs (never exposing `costCents`, `costCurrency`, or `supplier`).

---

## Rate Limiting Subsystem

[`src/lib/rate-limit.ts`](../src/lib/rate-limit.ts) protects public endpoints against abuse using a dual-backend fixed-window limiter:

1. **Primary (Distributed): Upstash Redis REST**
   - Activated when both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set.
   - Executes a single HTTP `POST ${url}/pipeline` call:
     ```json
     [
       ["INCR", "ratelimit:<prefix>:<ip>"],
       ["PEXPIRE", "ratelimit:<prefix>:<ip>", "<windowMs>", "NX"],
       ["PTTL", "ratelimit:<prefix>:<ip>"]
     ]
     ```
   - Gracefully falls back to the local in-memory limiter if Upstash is unconfigured or returns a non-OK/malformed response.
2. **Fallback (Single-Instance): Bounded In-Memory Store**
   - `checkMemoryRateLimit()` stores counters in a `Map<string, MemoryRateLimitEntry>` capped at `MAX_MEMORY_KEYS = 5000`.
   - Refreshes insertion order on active hits and evicts expired entries first, then oldest keys, when at capacity.
3. **Client IP Extraction & `429` Response**:
   - `getClientIp()` checks `x-forwarded-for` (first IP), `x-real-ip`, and `cf-connecting-ip` (truncated to 64 chars).
   - `rateLimitResponse()` returns HTTP `429` with `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining: 0`, and `X-RateLimit-Reset` headers.

---

## Environment Variables

Defined in [`.env.example`](../.env.example):

| Variable | Required | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | Neon Serverless PostgreSQL connection string (`?sslmode=require`) |
| `AUTH_SECRET` | Yes | 32-byte random secret for Auth.js JWT signing (`npx auth secret`) |
| `AUTH_URL` | Yes (local/custom) | Canonical base URL for Auth.js callbacks (e.g., `http://localhost:3000`) |
| `ADMIN_ALLOWED_EMAILS` | Yes | Comma-separated email allowlist permitted to register/sign in as `ADMIN` |
| `R2_ACCOUNT_ID` | Yes (media/receipts) | Cloudflare account ID for R2 endpoint URL |
| `R2_ACCESS_KEY_ID` | Yes (media/receipts) | Cloudflare R2 S3-compatible access key |
| `R2_SECRET_ACCESS_KEY` | Yes (media/receipts) | Cloudflare R2 S3-compatible secret key |
| `R2_BUCKET_NAME` | Yes (media/receipts) | Private Cloudflare R2 bucket name |
| `UPSTASH_REDIS_REST_URL` | Optional | Upstash Redis REST base URL for distributed API rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | Optional | Upstash Redis REST bearer token |
| `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` / `NEXT_PUBLIC_SITE_URL` | Optional | Fallback origin hints for `getSiteOrigin()` when request headers are absent |

---

## Testing & Database Operations

### Unit Test Suite (`tests/`)

The repository uses Node's built-in `node:test` runner via `tsx` (`14` test cases across 3 suites):

| Test File | Coverage |
| :--- | :--- |
| [`tests/manual-order.test.ts`](../tests/manual-order.test.ts) | Multi-line order construction, line coalescing, Zod/carat validation errors, snapshot immutability, multi-currency JIT procurement aggregation, cover-photo fallback |
| [`tests/customer-matching.test.ts`](../tests/customer-matching.test.ts) | IG handle & Malaysian phone (`01x` -> `601x`) normalization, non-destructive field enrichment, anonymous order exclusion, newest-first idempotent backfill, customer directory stats |
| [`tests/rate-limit.test.ts`](../tests/rate-limit.test.ts) | Proxy IP extraction, fixed-window reset timing, `MAX_MEMORY_KEYS` eviction, HTTP `429` header generation |

Run all unit tests locally:

```bash
npx tsx --test tests/rate-limit.test.ts tests/manual-order.test.ts tests/customer-matching.test.ts
```

### Drizzle CLI Scripts (`package.json`)

```bash
npm run db:generate   # Generate SQL migration files into ./drizzle
npm run db:push       # Push schema changes directly to Neon PostgreSQL
npm run db:studio     # Launch Drizzle Studio database browser
```
