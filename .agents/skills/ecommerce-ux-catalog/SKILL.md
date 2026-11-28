---
name: ecommerce-ux-catalog
description: Enforces SEO-first hybrid Next.js App Router rendering, URL-synced multi-faceted catalog filters, manual DuitNow QR receipt checkout (MYR, Malaysia shipping, non-refundable), JIT factory procurement tracking, and strict Laws of UX for the /admin dashboard.
---

# E-Commerce UX & Catalog Architecture (`stayreal243`)

Enforce these storefront, checkout, and admin UX rules across all pages and components.

## 1. Storefront & SEO-First Hybrid Rendering
- **Next.js App Router** hybrid rendering:
  - **Product Detail & Category Pages:** Server Components with SSG/ISR, `generateMetadata()`, and valid JSON-LD `Product` structured data.
  - **Cart & Admin Flows:** Dynamic SSR + client state.
- **URL-Synced Filters:** Multi-faceted filters (category, material, stone, price range, sort) must sync to URL search parameters (`?category=...&sort=...`) for shareability, accessibility, and SEO crawlability.
- **Pricing & Cart:**
  - Display clear pricing in **MYR (`RM`)** on all product cards and detail pages. Store monetary amounts as integer sen (scaled by `100`) to avoid floating-point errors.
  - Do **not** display stock counts on the storefront (business operates on just-in-time factory ordering).
  - Persist cart client-side, and **always re-validate prices, variants, and shipping server-side** at checkout.
- **Variants & Jewelry Sizing:**
  - Support product variants (including ring sizes `11–22` and optional custom sizes where enabled, preserving compatibility with the legacy order book data model).

## 2. Manual Payment & Malaysia Checkout Flow
- **No Payment Gateways:** Do **not** integrate Stripe or any third-party payment gateway.
- **Shipping Rules (Malaysia Only):**
  - West Malaysia: **Free Shipping (`RM 0.00`)**.
  - East Malaysia (Sabah, Sarawak, Labuan): **`+RM 7.00`**.
  - **No tax handling** required.
- **Refund Policy:** Clearly display the **strict non-refundable policy** before order submission.
- **Checkout Flow:**
  1. Create order in `PENDING` state with an unguessable token and email-delivered passcode/PIN.
  2. Display **DuitNow QR / bank transfer instructions**.
  3. Allow customer to upload their payment receipt (`JPG`, `PNG`, `PDF`, max `5MB`).
  4. Order remains `PENDING` until manually reviewed in `/admin`.

## 3. Admin Dashboard (`/admin`) — Laws of UX
Strictly apply **Laws of UX** (`lawsofux.com`):
- **Hick’s Law (4 Top KPIs Max):**
  1. `Pending Receipt Approvals`
  2. `Orders to Ship`
  3. `Total Revenue (MYR)`
  4. `Items to Order (Factory)` (aggregated unfulfilled/approved quantities per SKU/variant for JIT factory ordering)
- **Jakob’s Law (Familiar Layout):**
  - Standard left-sidebar layout: `Overview`, `Orders`, `Procurement` (Factory Order List), `Products`, `Categories`, `Settings`.
  - **Slide-over inspection drawer** for orders displaying the uploaded payment receipt (via <=15-min pre-signed URL) side-by-side with the order total, shipping region, and line items.
- **Fitts’s Law (Action Ergonomics):**
  - Large, high-contrast primary action buttons (`Approve Payment`, `Reject Receipt`) placed cleanly inside the inspection drawer.
  - Physically separate destructive actions (`Delete` / `Cancel`) from primary approval actions.
- **Miller’s Law (Scannable Chunking):**
  - Limit order table columns to 6 scannable chunks: `Order ID & Date`, `Customer`, `Total (MYR)`, `Receipt`, `Status`, `Quick Action`.
