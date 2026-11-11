# Architecture

Makhzan is a B2B agricultural export trading platform connecting Pakistani suppliers/exporters with international (initially Gulf) wholesale buyers.

> **Status: Phase 1 – foundation only.** The monorepo, tooling, database workflow and a health-checked API exist. No marketplace features (auth, products, orders, quotations, chat, payments, warehouse, admin functions) are implemented yet.

## System overview

```
 apps/mobile (Expo)    apps/web (Next.js)    apps/admin (Next.js)
        \                    |                    /
         \------- packages/api-client ----------/        (typed HTTP only)
                             |
                      services/api (NestJS)      <- ALL business logic lives here
                             |
                      packages/database          <- Prisma schema, migrations, client
                             |
                        PostgreSQL
```

Shared, framework-free packages used on both sides: `packages/shared` (types/constants), `packages/validators` (Zod schemas). `packages/ui` (React, Tailwind class names) is shared by web and admin only. `packages/config` holds tsconfig/ESLint presets.

## Principles

1. **Business logic only in the backend.** Clients render and call the API; they never duplicate rules.
2. **Clients never touch the database.** Only `services/api` imports `@makhzan/database`.
3. **One schema, one database, one migration history** – owned by `packages/database`.
4. **Single source of truth for contracts.** Request validation is a Zod schema in `@makhzan/validators`, used by the API's `ZodValidationPipe` and available to clients; response shapes are typed in `@makhzan/shared`.
5. **Modular monolith.** No microservices. Features are NestJS modules under `services/api/src/modules/<feature>`.
6. **Secrets stay server-side.** Only `services/api` and `packages/database` read `.env`. Frontends have no access to `DATABASE_URL`; only deliberately public `NEXT_PUBLIC_*` / `EXPO_PUBLIC_*` values may ever reach them.

## Backend (services/api)

- NestJS 12 (ESM), REST, global prefix `/api/v1`.
- **Config**: `AppConfigModule` validates the environment with Zod at boot and fails fast with a readable message.
- **Database**: `PrismaService` extends the shared `PrismaClient`, connects on module init and disconnects on shutdown (`enableShutdownHooks`).
- **Cross-cutting (already in place)**
  - `ResponseInterceptor` – wraps success in `{ success: true, data, meta? }`; return `new Paginated(items, meta)` for lists.
  - `AllExceptionsFilter` – single place that turns any error into `{ success: false, error: { code, message, details? }, path, timestamp }`; unknown errors never leak internals.
  - `ZodValidationPipe` – validates body/query/params using shared schemas; failures are `400 VALIDATION_FAILED` with per-field details.
- **Layering rule for features**: controller (HTTP + validation) → service (business logic, transactions) → `PrismaService`. No queries in controllers.
- **Transactions**: multi-record operations use `prisma.$transaction`. Inventory logic (future) must do atomic conditional updates inside a transaction.
- **Audit**: the `AuditLog` table exists; a write helper will be added with the first business operation that needs it.

## Frontends

- **web / admin**: Next.js 16 (App Router, Turbopack), Tailwind CSS 4, shared `@makhzan/ui`. Tailwind scans `packages/ui/src` via `@source`.
- **mobile**: Expo SDK 58, Expo Router, Expo-Go compatible (no custom native modules). One app with role-based dashboards later (buyers and suppliers).

## Build model

Shared libraries compile to `dist/` (CommonJS + `.d.ts`) with `tsc`; consumers import the built output. Turborepo orders tasks (`^build`). `packages/database` runs `prisma generate` as part of its build. The API is ESM and consumes those CommonJS packages. See [DECISIONS.md](DECISIONS.md).

## Out of scope for now

Authentication/authorization, product listings, purchase requests, quotations, negotiations, samples, orders, inventory, inspections, export documentation, shipments, payments, warehouse and support tooling. Each will be a later phase with its own Prisma models, API module and docs update.
