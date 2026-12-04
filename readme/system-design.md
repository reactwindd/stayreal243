# System Design

`stayreal243` is designed around a **single-deployment, dual-surface architecture** on Next.js 15 App Router: a public SEO-first storefront (`(store)`) and a private, Passkey-protected operations cockpit (`/admin`) sharing a unified Neon Serverless PostgreSQL database and a private Cloudflare R2 object store.

---

## Architecture Overview

```mermaid
flowchart TB
    subgraph Clients["Clients (Browser & Installable PWA)"]
        StoreUI["Public Storefront<br/>/, /product/[id], /cart"]
        AdminUI["Admin Cockpit<br/>/admin/*"]
        SW["Service Worker (public/sw.js)<br/>Network Pass-Through"]
    end

    subgraph NextApp["Next.js 15 App Router (Node.js + Edge)"]
        EdgeMW["Edge Middleware (src/middleware.ts)<br/>JWT Role Check on /admin & /api/admin"]
        SSR["Server Components<br/>force-dynamic + SEO Metadata + JSON-LD"]
        Actions["Server Actions (src/app/admin/actions.ts)<br/>requireAdmin() + Zod + db.batch()"]
        API["Route Handlers (src/app/api/*)<br/>Auth, Cart Sync, Media Proxy, Receipts"]
    end

    subgraph Services["Managed Backing Services"]
        Neon["Neon Serverless PostgreSQL<br/>(neon-http + Drizzle ORM)"]
        R2["Cloudflare R2 Private Bucket<br/>(products/* & receipts/*)"]
        Upstash["Upstash Redis REST (Optional)<br/>Distributed Rate Limiting"]
    end

    StoreUI --> SSR
    StoreUI --> API
    AdminUI --> EdgeMW --> SSR
    AdminUI --> EdgeMW --> Actions
    AdminUI --> EdgeMW --> API
    StoreUI -.-> SW
    AdminUI -.-> SW

    SSR --> Neon
    Actions --> Neon
    API --> Neon
    API --> R2
    Actions --> R2
    API --> Upstash
```

### Core Architectural Principles

1. **Dynamic Server Rendering (`force-dynamic`)**: All storefront and admin pages opt into `export const dynamic = "force-dynamic"` so pricing, active flags, order statuses, and procurement tallies reflect live database state without stale static caches.
2. **Defense-in-Depth Access Control**: Every `/admin` and `/api/admin` request passes Edge middleware first (`src/middleware.ts`) and re-verifies session `role === "ADMIN"` plus database `tokenVersion` via `requireAdmin()` (`src/lib/admin-guard.ts`) before reading or mutating any data.
3. **Private-Only Object Storage**: Neither product photos nor payment receipts are served from a public R2 bucket URL. Public catalog images are gated behind active-product checks (`/api/products/photo` and `/api/products/og/[id]`), while receipts are accessible only to authenticated admins via <= 15-minute pre-signed URLs.
4. **Snapshot-Immutable Financial Records**: Order lines copy product names, specifications, supplier labels, retail prices (`MYR` sen), and factory costs (`CNY` / `KRW` / `MYR` minor units) at order creation time so later catalog edits never rewrite historical financials.

---

## Surface Separation

| Surface | Route Prefix | Auth Model | Primary Responsibilities |
| :--- | :--- | :--- | :--- |
| **Storefront** | `/`, `/product/[id]`, `/cart`, `/terms`, `/privacy` | Public (no customer login required) | Catalog browsing, search/filter/sort, variant & carat selection, shopping bag synchronization, shipping estimation, legal policies |
| **Admin Cockpit** | `/admin`, `/admin/orders`, `/admin/procurement`, `/admin/products`, `/admin/categories`, `/admin/customers`, `/admin/settings` | Auth.js v5 WebAuthn Passkeys + `ADMIN_ALLOWED_EMAILS` allowlist | KPI overview, manual order intake, receipt upload & review, factory procurement tracking, catalog & category CRUD, customer CRM, legacy backup import |
| **Public APIs** | `/api/store/cart-sync`, `/api/products/photo`, `/api/products/og/[id]`, `/api/auth/[...nextauth]` | Rate-limited per IP | Cart price/availability validation, active product image redirect, OG image streaming, WebAuthn auth endpoints |
| **Admin APIs** | `/api/admin/products/photo`, `/api/admin/receipts/upload`, `/api/admin/receipts/[orderId]` | Dual-layer RBAC (`middleware.ts` + `requireAdmin()`) | Product photo upload/preview, private receipt upload with magic-byte validation, pre-signed receipt URL issuance |

---

## Catalog & Multi-Variant Domain Model

The `products` table stores individual purchasable SKUs/variants, while the public catalog groups rows sharing the same `name` into a single **parent product** (`buildPublicProductGroup` in [`src/lib/store-queries.ts`](../src/lib/store-queries.ts)).

```mermaid
flowchart LR
    Rows["products table rows<br/>(same product.name)"] --> Group["PublicProduct Group"]
    Group --> Gallery["Shared Cover Gallery<br/>(coverPhotoKeys / coverPhotoKey)"]
    Group --> Range["Computed Price Range<br/>(minPriceCents .. maxPriceCents)"]
    Group --> Variants["Ordered Variants<br/>(ORDER BY sortOrder ASC, updatedAt DESC)"]
    Variants --> Standard["STANDARD Variant<br/>spec + priceCents + optional photoKey"]
    Variants --> Ring["RING Variant<br/>caratOptions JSONB (label, costCents, priceCents)<br/>+ ringSizes JSONB + ringOtherSize"]
```

### Design Rules

- **Parent vs. Variant Media**:
  - `coverPhotoKeys` (ordered array, up to 12) and `coverPhotoKey` (primary) represent the parent product gallery shared across variants.
  - `photoKey` represents an optional variant-specific image. If `coverPhotoKeys` and `coverPhotoKey` are empty, gallery assembly falls back to variant `photoKey` values.
  - Only rows with `active = true` appear in the public catalog, sitemap, and `/api/products/photo` proxy.
- **Ring & Carat Pricing Tiers**:
  - Products with `productType = "RING"` support structured `caratOptions` (`[{ label, costCents, priceCents }]`) as well as configurable `ringSizes` (e.g., `"11"`–`"22"` presets) and `ringOtherSize` toggle.
  - Public queries (`sanitizeCaratOptions` in [`src/lib/store-queries.ts`](../src/lib/store-queries.ts)) strip `costCents`, `costCurrency`, and `supplier` before sending data to storefront clients so wholesale margins and factory sources never leak.
- **Standalone vs. Multi-Variant Promotion**:
  - A product with one variant whose `spec` is `""` is marked `isStandalone = true`.
  - `upsertProductAction` supports promoting an existing standalone blank-spec row into a named variant via `promoteStandaloneSpec` when additional variants are added under the same product `name`.

---

## Storefront Cart & Synchronization Flow

Customer bag state lives in browser `localStorage` under `stayreal243_bag_v1` ([`src/components/store/StoreCartProvider.tsx`](../src/components/store/StoreCartProvider.tsx)) and reconciles with live database state whenever the cart drawer opens or `/cart` mounts.

```mermaid
sequenceDiagram
    actor Buyer
    participant CartUI as StoreCartProvider / CartDrawer
    participant API as POST /api/store/cart-sync
    participant DB as Neon PostgreSQL (products)

    Buyer->>CartUI: Add variant (productId, caratLabel, ringSize, qty)
    CartUI->>CartUI: Persist to localStorage (stayreal243_bag_v1)
    Buyer->>CartUI: Open Cart Drawer or visit /cart
    CartUI->>API: POST { productIds: [...] } (rate limited: 45/min/IP)
    API->>DB: SELECT id, name, spec, active, priceCents, caratOptions, photoKey
    DB-->>API: Live product rows
    API-->>CartUI: { items: { [id]: { active, priceCents, caratOptions, ... } } }
    CartUI->>CartUI: Mark inactive/missing items unavailable=true;<br/>refresh prices & names in localStorage
```

- **Composite Line Key**: Cart items are keyed by `` `${productId}::${caratLabel.trim()}::${ringSize.trim()}` `` so different carat tiers or ring sizes for the same product remain distinct entries.
- **Shipping Calculation**: `store_settings` configures `westShippingCents` (default `0`, West Malaysia) and `eastShippingCents` (default `700` sen / RM 7.00, East Malaysia).
- **Checkout Status**: In [`src/components/store/CartDrawer.tsx`](../src/components/store/CartDrawer.tsx), the direct self-checkout button is currently rendered as disabled with a readiness notice (`checkoutReadyNote`), while live order intake is performed through the admin manual order workflow (`ManualOrderForm`) after off-platform/DM payment confirmation.

> [!NOTE]
> The `orders` schema already provisions `guestToken` and `guestPasscodeHash` columns for future self-service guest order tracking and receipt re-upload flows.

---

## Order Lifecycle & JIT Factory Procurement

`stayreal243` operates a **made-to-order / just-in-time (JIT)** fulfillment model where stock is ordered from partner factories only after customer orders are placed and reviewed.

### Order State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING: createManualOrderAction / Legacy Import
    PENDING --> APPROVED: reviewOrderStatusAction (Payment verified)
    PENDING --> REJECTED: reviewOrderStatusAction (Invalid receipt)
    PENDING --> CANCELLED: reviewOrderStatusAction
    APPROVED --> SHIPPED: reviewOrderStatusAction (+ tracking)
    REJECTED --> PENDING: Re-review after new receipt upload
    APPROVED --> CANCELLED: reviewOrderStatusAction
    PENDING --> SoftDeleted: softDeleteOrderAction (deletedAt = YYYY-MM-DD)
    APPROVED --> SoftDeleted: softDeleteOrderAction
    REJECTED --> SoftDeleted: softDeleteOrderAction
    CANCELLED --> SoftDeleted: softDeleteOrderAction
```

Every transition executed via `reviewOrderStatusAction` or `softDeleteOrderAction` atomically updates `orders` (`status`, `tracking`, `reviewedBy`, `reviewedAt`, `updatedAt`, or `deletedAt`) and appends an entry to `audit_logs` inside a single `db.batch([...])` transaction.

### Manual Order Pipeline (`src/lib/manual-order.ts`)

1. **Input Validation**: `createManualOrderInputSchema` enforces customer metadata, shipping region (`WEST_MY` | `EAST_MY`), up to 50 items, and quantities `1..9999`.
2. **Product & Carat Resolution**: `resolveManualOrderLine` looks up each `productId`, resolves `caratLabel` against `caratOptions` (throwing on invalid carat labels), and computes `spec` as `` `${carat} · ${baseSpec}` `` when both differ.
3. **Line Coalescing**: `coalesceResolvedOrderLines` merges duplicate rows within the same order sharing identical `(productId, spec, supplier, costCents, costCurrency, priceCents, ringSize, customSize, customColor)`, summing `qty` (enforcing `<= 9999`) and `customFeeCents`.
4. **Order Code & Timezone**: Order codes follow `SR-YYMMDD-XXXX` using `todayMY()` in `Asia/Kuala_Lumpur`.
5. **Atomic Write**: Customer creation/enrichment (if applicable), `orders` insert, `order_lines` insert, and `audit_logs` (`CREATE_ORDER`) insert execute together in `db.batch()`.

### JIT Factory Procurement Aggregation (`src/lib/procurement.ts`)

The `/admin/procurement` view calls `aggregateProcurementGroups` to consolidate individual customer order lines into actionable factory purchase rows:

- **Eligibility**: By default, only non-deleted orders in `APPROVED` or `SHIPPED` status are included (`includePending = false`). Passing `?includePending=1` includes `PENDING` orders for demand forecasting.
- **Grouping Key**: Lines are grouped by:
  `(productId ?? name, spec, supplier, costCents, costCurrency, ringSize, customSize, customColor)`
- **Progress & Multi-Currency Costing**:
  - `toOrderQty = Math.max(0, line.qty - line.bought)` per line, summed per group.
  - Remaining factory outlay (`costToOrderByCurrency`) is accumulated separately per `costCurrency` (`CNY`, `KRW`, `MYR`) using `costCents * toOrderQty` without mixing FX rates.
  - Batch updates (`updateProcurementBatchAction`) clamp `bought` server-side with PostgreSQL `LEAST(bought, order_lines.qty)` so bought counts never exceed ordered quantity.
- **Image Fallback Chain**: Each procurement group resolves its thumbnail via `variant.photoKey` -> `product.coverPhotoKey` -> `product.coverPhotoKeys[0]` -> first cover photo found for any product sharing `line.name`.

---

## Customer Identity Resolution

Because buyers arrive across Instagram DMs, WhatsApp, and manual invoices, [`src/lib/customer-matching.ts`](../src/lib/customer-matching.ts) normalizes contact identifiers deterministically so repeat orders link to a single customer profile without merging unrelated buyers who happen to share a display name.

```mermaid
flowchart TD
    Start["Incoming Order<br/>(selectedCustomerId, ig, phone, address)"] --> Selected{"selectedCustomerId<br/>provided?"}
    Selected -- Yes --> FoundById["Link existing customer"]
    Selected -- No --> NormIG["normalizeInstagramHandle(ig)<br/>Strip URLs, leading @, lowercase"]
    NormIG --> MatchIG{"Matches existing<br/>customer.ig?"}
    MatchIG -- Yes --> Enrich["Link & patch blank fields only<br/>(never overwrite non-empty data)"]
    MatchIG -- No --> NormPhone["normalizePhoneDigits(phone)<br/>01x... (9-11 digits) -> 601x..."]
    NormPhone --> MatchPhone{"Matches existing<br/>customer.phone (>=7 digits)?"}
    MatchPhone -- Yes --> Enrich
    MatchPhone -- No --> HasId{"Has cleanIg OR<br/>normPhone?"}
    HasId -- Yes --> Create["Create new customer profile"]
    HasId -- No --> Anonymous["Leave customerId = null<br/>(avoid name-only false merges)"]
```

- **Historical Backfill**: `migrateCustomersFromOrdersAction` runs `planCustomerMigrationFromOrders`, sorting active unlinked orders (`deletedAt IS NULL`) newest-first by `orderDate` so newly created customer records capture the buyer's most recent shipping address and contact information, then executes all inserts, patches, order links, and an audit log entry in a single `db.batch()`.

---

## Security & Defense-in-Depth

| Control Layer | Mechanism | Enforcement Point |
| :--- | :--- | :--- |
| **Authentication** | Auth.js v5 WebAuthn Passkeys (`next-auth/providers/passkey`) | [`src/auth.ts`](../src/auth.ts), [`src/app/admin/login/page.tsx`](../src/app/admin/login/page.tsx) |
| **Admin Allowlist** | Case-insensitive match against comma-separated `ADMIN_ALLOWED_EMAILS` | `resolveRoleForEmail()` in [`src/auth.config.ts`](../src/auth.config.ts) |
| **Layer 1 RBAC (Edge)** | Rejects unauthenticated or non-`ADMIN` requests on `/admin/*` (redirect) and `/api/admin/*` (HTTP `403`) | [`src/middleware.ts`](../src/middleware.ts) |
| **Layer 2 RBAC (Server)** | Verifies `session.user.role === "ADMIN"` and compares JWT `tokenVersion` against `users.token_version` in PostgreSQL | `requireAdmin()` in [`src/lib/admin-guard.ts`](../src/lib/admin-guard.ts) |
| **Global Session Revocation** | Increments `users.token_version` (`revokeAllSessionsAction`), immediately invalidating all issued JWTs | [`src/app/admin/actions.ts`](../src/app/admin/actions.ts) |
| **Private File Validation** | Checks declared MIME type, 5 MB cap, and binary magic bytes (JPEG, PNG, PDF, WEBP) before R2 upload | `validateReceiptBytes()` in [`src/lib/r2.ts`](../src/lib/r2.ts) |
| **Pre-Signed URL Bounds** | Bounds R2 pre-signed `GetObjectCommand` URLs to `60..900` seconds (<= 15 minutes) | `getReceiptPresignedUrl()` in [`src/lib/r2.ts`](../src/lib/r2.ts) |
| **API Rate Limiting** | Per-IP fixed-window limiting via Upstash Redis REST pipeline, falling back to 5,000-key bounded memory store | [`src/lib/rate-limit.ts`](../src/lib/rate-limit.ts) |
| **HTTP Security Headers** | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS, `Permissions-Policy`, and strict CSP (`frame-ancestors 'none'`, `object-src 'none'`) | [`next.config.ts`](../next.config.ts) |

> [!WARNING]
> `.env.example` documents `ALLOW_LOCAL_DEV_ADMIN_BYPASS` as a dev-only comment, and [`src/lib/admin-guard.ts`](../src/lib/admin-guard.ts) strictly enforces `requireAdmin()` without any bypass branch in code. Never expose admin routes without `AUTH_SECRET` and `ADMIN_ALLOWED_EMAILS` configured.

---

## Internationalization, SEO & PWA

- **Bilingual i18n (`zh` / `en`)**:
  - [`src/lib/i18n-server.ts`](../src/lib/i18n-server.ts) reads the `stayreal_locale` cookie, defaulting to `"zh"` (`"en"` when explicitly set).
  - [`src/lib/i18n.ts`](../src/lib/i18n.ts) provides typed `MESSAGES` dictionaries for both the public storefront and `/admin`, synchronized client-side via `LocaleProvider`.
- **SEO & Social Sharing**:
  - [`src/lib/site-url.ts`](../src/lib/site-url.ts) resolves the active origin from `x-forwarded-host` / `host` headers (validated against `^[a-z0-9.-]+(:\d+)?$/i`), falling back to `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`, or `NEXT_PUBLIC_SITE_URL`.
  - [`src/app/product/[id]/page.tsx`](../src/app/(store)/product/[id]/page.tsx) generates locale-aware Open Graph / Twitter cards pointing to `/api/products/og/[id]` (which streams R2 image bytes directly with `Cache-Control: public, max-age=3600, s-maxage=3600` for social scrapers) and embeds sanitized Schema.org `Product` JSON-LD (`Offer` or `AggregateOffer` in `MYR`).
  - [`src/app/robots.ts`](../src/app/robots.ts) allows `/`, `/product/`, `/terms`, `/privacy`, `/api/products/` while disallowing `/admin`, `/api/`, and `/cart`. [`src/app/sitemap.ts`](../src/app/sitemap.ts) dynamically emits URLs for all active grouped products.
- **PWA (`src/app/manifest.ts` & `public/sw.js`)**:
  - Targets `start_url: "/admin"` in `standalone` display mode so operators can install the order book on mobile/desktop.
  - `public/sw.js` intentionally acts as a **network pass-through** (`fetch` listener with no Cache Storage writes) so live Neon PostgreSQL queries and short-lived private R2 pre-signed receipt URLs are never cached offline or stale.
