# stayreal243 Documentation

This directory contains the technical architecture and backend engineering documentation for `stayreal243`.

## Documents

| Guide | Focus | Key Topics Covered |
| :--- | :--- | :--- |
| [System Design](system-design.md) | End-to-end architecture & domain workflows | Component topology, multi-variant product grouping, storefront & cart sync, order state machine, JIT factory procurement, customer identity resolution, defense-in-depth security, bilingual i18n, SEO, and PWA design |
| [Backend Reference](backend.md) | Data model, auth, storage, APIs & server logic | Drizzle PostgreSQL schema & ER diagram, Auth.js v5 WebAuthn Passkeys & `tokenVersion` revocation, Cloudflare R2 magic-byte & pre-signed URL pipeline, HTTP Route Handlers, Server Actions, Upstash/in-memory rate limiting, environment variables, and unit tests |

## Suggested Reading Order

1. Start with **[System Design](system-design.md)** to understand how the public storefront, private admin workspace, order book, and factory procurement pipelines fit together.
2. Consult **[Backend Reference](backend.md)** when modifying database tables in [`src/db/schema.ts`](../src/db/schema.ts), adding endpoints in [`src/app/api/`](../src/app/api/), or extending mutations in [`src/app/admin/actions.ts`](../src/app/admin/actions.ts).
