<div align="center">
  <img src="src/app/icon.svg" alt="stayreal243 monogram" width="84" height="84" />
  <h1>stayreal243</h1>
  <p><strong>Curated Moissanite &amp; 925 Silver Storefront, Order Book, and JIT Factory Procurement Platform</strong></p>
</div>

`stayreal243` is a full-stack Next.js 15 application combining a bilingual (`zh` / `en`) customer-facing jewelry catalog with a Passkey-secured `/admin` operations console for manual order entry, private payment receipt verification, customer matching, and multi-currency just-in-time (JIT) factory procurement.

> [!NOTE]
> Detailed architecture and backend specifications live in the [`readme/`](readme/README.md) directory:
> - [System Design](readme/system-design.md)
> - [Backend Reference](readme/backend.md)

---

## Key Capabilities

- **Hybrid Storefront (`/` & `/product/[id]`)**: Server-rendered catalog grouped by parent product name across `STANDARD` and `RING` variants, with carat-tier pricing (`caratOptions`), live search/sorting, JSON-LD structured data, and dynamic Open Graph product previews.
- **Synchronized Shopping Bag (`/cart`)**: Client-side `localStorage` persistence (`stayreal243_bag_v1`) validated against live database prices and active flags via `POST /api/store/cart-sync`, supporting West Malaysia (free) and East Malaysia (+RM 7.00) shipping tiers.
- **Passkey-Authenticated Admin Console (`/admin`)**: Passwordless WebAuthn authentication (`next-auth` v5 beta + `@simplewebauthn`) restricted to allowlisted emails (`ADMIN_ALLOWED_EMAILS`), backed by Edge middleware and server-side `tokenVersion` verification.
- **Order Book & Audit Trail (`/admin/orders`)**: Transactional manual order creation with line-item coalescing, historical price/cost snapshotting, soft deletion, printable invoices, and immutable `audit_logs` records for every status review.
- **Private Receipt Storage**: Payment proofs (JPG, PNG, PDF up to 5 MB) verified via magic-byte inspection and stored in a private Cloudflare R2 bucket, exposed to admins solely through short-lived (max 15-minute) pre-signed URLs.
- **JIT Factory Procurement (`/admin/procurement`)**: Aggregates `APPROVED` and `SHIPPED` order lines by product, spec, supplier, size, and customization, tracking `bought` quantities and remaining factory outlay separately in `CNY` (RMB), `KRW`, and `MYR`.
- **Deterministic Customer CRM (`/admin/customers`)**: Matches repeat buyers by normalized Instagram handle first and Malaysian phone number (`601x...`) second, with idempotent backfill from historical orders.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 15.3 (App Router, Turbopack), React 19, TypeScript 5 | Hybrid SSR storefront, Server Actions, Route Handlers |
| **Database & ORM** | Neon Serverless PostgreSQL (`@neondatabase/serverless`), Drizzle ORM | `neon-http` queries, atomic `db.batch()` writes, schema migrations |
| **Authentication** | Auth.js v5 (`next-auth@5.0.0-beta.32`), `@auth/drizzle-adapter`, WebAuthn Passkeys | Passwordless admin auth with JWT + `tokenVersion` revocation |
| **Object Storage** | Cloudflare R2 via `@aws-sdk/client-s3` & `s3-request-presigner` | Private receipt & product photo storage with pre-signed URLs |
| **Rate Limiting** | Upstash Redis REST (`INCR` / `PEXPIRE` / `PTTL`) + in-memory fallback | Sliding/fixed-window protection on auth, media, and cart APIs |
| **Styling & Motion** | Tailwind CSS v4, `motion`, `lucide-react`, `zod` | Responsive UI, schema validation, bilingual `zh`/`en` dictionaries |

---

## Documentation Index

| Document | Contents |
| :--- | :--- |
| [readme/README.md](readme/README.md) | Documentation directory overview and reading paths |
| [readme/system-design.md](readme/system-design.md) | Architecture diagrams, product grouping, order lifecycle, procurement aggregation, customer matching, security boundaries, SEO & PWA |
| [readme/backend.md](readme/backend.md) | Drizzle PostgreSQL schema & ER diagram, RBAC & Passkey flow, R2 media pipeline, API route reference, Server Actions, rate limiter, tests |

---

## Quick Start

### Prerequisites

- **Node.js** 20+ (verified on Node v24.21.0)
- **Neon PostgreSQL** database (`DATABASE_URL`)
- **Cloudflare R2** private bucket credentials (`R2_*`) for receipt and product photo uploads
- **Upstash Redis** REST credentials (optional; falls back to per-instance in-memory rate limiting when omitted)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and populate the required variables:

```bash
cp .env.example .env
```

> [!IMPORTANT]
> Generate `AUTH_SECRET` with `npx auth secret` and add at least one email address to `ADMIN_ALLOWED_EMAILS` before attempting WebAuthn Passkey registration at `/admin/login`. See [Backend Reference — Environment Variables](readme/backend.md#environment-variables) for every variable.

### 3. Push Database Schema

```bash
npm run db:push
```

### 4. Run Local Development Server

```bash
npm run dev
```

Open `http://localhost:3000` for the storefront or `http://localhost:3000/admin/login` to register an admin Passkey.

### 5. Verification Commands

```bash
npm run typecheck
npm run lint
npx tsx --test tests/rate-limit.test.ts tests/manual-order.test.ts tests/customer-matching.test.ts
```

---

## Project Structure

```text
.
├── drizzle/                    # Generated SQL migration artifacts
├── public/                     # PWA icons and network-passthrough service worker (sw.js)
├── readme/                     # Detailed system design & backend documentation
├── src/
│   ├── app/
│   │   ├── (store)/            # Public storefront routes (/, /product/[id], /cart, /terms, /privacy)
│   │   ├── admin/              # Protected /admin cockpit, login, and Server Actions (actions.ts)
│   │   └── api/                # Route Handlers (auth, cart-sync, product photos/OG, admin receipts)
│   ├── components/
│   │   ├── admin/              # Admin drawers, croppers, forms, and management tables
│   │   └── store/              # Catalog grid, spotlight banner, product detail, and cart drawer
│   ├── db/                     # Neon HTTP client (index.ts) and Drizzle schema (schema.ts)
│   ├── lib/                    # RBAC guard, R2 client, rate limiter, procurement, customer matching, i18n
│   ├── auth.ts                 # Auth.js v5 full config with DrizzleAdapter & Passkey provider
│   ├── auth.config.ts          # Edge-compatible auth callbacks and email allowlist resolution
│   └── middleware.ts           # Edge route protection for /admin/* and /api/admin/*
└── tests/                      # Unit tests (node:test via tsx)
```
