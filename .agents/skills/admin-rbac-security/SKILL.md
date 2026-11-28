---
name: admin-rbac-security
description: Enforces defense-in-depth security for the stayreal243 admin dashboard and guest order access: Auth.js v5 with WebAuthn/Passkeys for ADMIN, dual-layer RBAC (Edge middleware + server-side re-verification), Cloudflare R2 private receipt storage with <=15-minute pre-signed URLs, guest order token + email passcode verification, and mandatory audit logging.
---

# Admin RBAC & Security Protocol (`stayreal243`)

Enforce these non-negotiable security controls on all admin routes, server actions, API routes, receipt uploads, and guest order lookups.

## 1. Authentication & MFA (Auth.js v5)
- Use **Auth.js / NextAuth v5** with **Neon + Drizzle ORM** adapter.
- **Never** use plain passwords, hardcoded credentials, or custom password hashing.
- Enforce **WebAuthn / Passkeys** for all `ADMIN` accounts. An `ADMIN` session must not be granted without verified MFA/Passkey authentication.

## 2. Dual-Layer RBAC (`CUSTOMER` vs `ADMIN`)
1. **Edge Middleware (`middleware.ts`):**
   - Intercept all `/admin/:path*` routes.
   - Verify the encrypted `HttpOnly` session and `role === "ADMIN"` before rendering. Redirect unauthenticated or non-admin requests immediately.
2. **Server-Side Mutation & Query Re-verification:**
   - Re-verify `session?.user?.role === "ADMIN"` at the very top of **every** Server Action and API Route that reads sensitive admin data, approves/rejects receipts, views factory procurement counts, or mutates products, categories, prices, or settings.
   - Never trust client-supplied user IDs, roles, or prices.

## 3. Private Receipt Upload & Viewing (Cloudflare R2)
- Store all customer payment receipts in a **private Cloudflare R2 bucket** (never `public/`).
- Validate uploads strictly on the server:
  - Allowed MIME types only: `image/jpeg`, `image/png`, `application/pdf` (verify magic bytes/headers, not just filename extension).
  - Maximum file size: `5MB` (`5 * 1024 * 1024` bytes).
- Serve receipts to `/admin` **exclusively** via short-lived **Pre-signed URLs** with a maximum expiry of **15 minutes** (`900` seconds).

## 4. Guest Checkout & Order Lookup Protection
- Guest order URLs must use an **unguessable random token** (UUID/nanoid), never sequential order IDs.
- Accessing an order status / receipt re-upload page requires verifying a **passcode/PIN** sent to the customer's email at checkout (stored as a cryptographic hash in the database, never plaintext), preventing URL enumeration or unauthorized viewing.

## 5. Mandatory Audit Logging
- Record `reviewedBy` (the approving/rejecting `ADMIN` user ID) and `reviewedAt` (UTC timestamp, displayed in `Asia/Kuala_Lumpur`) on **every** order status change.
- Log all status transitions (e.g., `PENDING` -> `APPROVED` / `REJECTED` / `SHIPPED` / `CANCELLED`) so changes are traceable.
