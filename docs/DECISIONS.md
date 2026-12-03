# Decisions

Lightweight ADR log. Newest at the bottom.

## D1 – Repository in its own git repo (2026-11-11)

The project folder sat inside a git repository rooted at the user's home directory, where `git add` could stage unrelated files and credentials. `git init` was run inside `MAKHZAN/` so the project has its own history. **Consequence:** the parent home-directory repo will show `MAKHZAN/` as an embedded repo; it should be ignored there.

## D2 – Prisma 7.10.1, pinned exactly

npm `latest` for `prisma` is an 8.0 release candidate, while `@prisma/client` latest is 7.10.1. We pin `prisma`, `@prisma/client` and `@prisma/adapter-pg` to `7.10.1`. Revisit when 8.0 is stable.

## D3 – TypeScript 5.9 for server/web/shared code; 6.0 for mobile

TypeScript 7.0 is `latest` but is a new major; ecosystem support (Prisma, Nest tooling, typescript-eslint) is unproven, so the monorepo uses `~5.9.3`. The mobile app uses `~6.0.3` because `expo install --fix` selects that for SDK 58. Mobile only type-checks (`noEmit`), so the split has no runtime impact. Revisit once all tooling supports 6/7.

## D4 – NestJS 12 is ESM-only → API is ESM, libraries stay CommonJS

`@nestjs/*` v12 cannot be `require()`d. `services/api` therefore has `"type": "module"`, `module: node16`, and `.js` extensions on relative imports. Shared libraries (`shared`, `validators`, `api-client`, `ui`, `database`) compile to CommonJS because Next.js, Metro and Prisma's generated client consume CJS most reliably; Node ESM imports CJS named exports without issue. Revisit if consumers go ESM-only.

## D5 – Libraries are built (`dist/`), not consumed as source

Each shared package emits JS + `.d.ts`; Turborepo builds dependencies first (`^build`). Slightly slower dev loop than source-level consumption, but identical behavior in Node, Next and Metro with no per-bundler transpile config.

## D6 – Zod instead of class-validator for request validation

One schema is both runtime validation and TypeScript type, and is shared with clients through `@makhzan/validators`. Implemented as `ZodValidationPipe`. Avoids duplicating DTO classes.

## D7 – Single root `.env`

`DATABASE_URL` is needed by both Prisma tooling and the API. A single repo-root `.env` (git-ignored; `.env.example` committed) avoids drift. The API's `ConfigModule` reads `.env` then `../../.env`; `prisma.config.ts` reads `../../.env`.

## D8 – pnpm build-script allow-list

pnpm 12 blocks dependency lifecycle scripts. `pnpm-workspace.yaml` → `allowBuilds` allows only `prisma`, `@prisma/engines`, `esbuild`; `@scarf/scarf` (telemetry) is explicitly denied.

## D9 – Turbopack root set explicitly in Next apps

Workspace packages live outside each app directory; `turbopack.root` points at the monorepo root so symlinked packages resolve.

## D10 – Tailwind CSS 4 (CSS-first)

Configured with `@import 'tailwindcss'` and `@source` for `packages/ui`; there is no `tailwind.config.js`.

## D11 – Lint scope

One root flat ESLint config (typescript-eslint recommended + `no-explicit-any`, `consistent-type-imports`). Next.js/React-specific ESLint plugins are not yet added; add them when the web/admin apps have real UI code.

## D12 – No database models in Phase 1

The schema contains only the generator and datasource. The migration, generate and runtime paths were verified end to end earlier with a temporary model, which was then removed to honor the Phase 1 scope. Models arrive with the phase that needs them.

## D13 – No Docker requirement

Local development uses a locally installed PostgreSQL. A `docker-compose.yml` can be added later for reproducible onboarding/CI.

## D14 – Package boundaries are enforced by lint

The root ESLint config forbids importing `@makhzan/database`, `@prisma/*` or `prisma` from `apps/**` and from every package except `packages/database`, and forbids importing `@makhzan/api` from anywhere. Allowed dependency direction: `apps → api-client / ui / shared / validators`; `services/api → database / shared / validators`; `shared` depends on nothing; `validators → shared`; `api-client → shared`. Violations fail `pnpm lint`.

## D15 – Mobile app structure and client-state libraries

`packages/mobile-core` (see D36) uses a feature-based layout under `src/` (`features/`, `components/ui`, `theme`, `config`, `lib`, `providers`, `stores`); the `app/` folder holds only thin Expo Router routes. TanStack Query owns server state, Zustand owns client-only UI state, and all backend access goes through `@makhzan/api-client` (`src/lib/api.ts`). Files use relative imports (no `@/` alias) because Metro resolves the package from source in each app. No custom `metro.config.js` is needed: Expo SDK 58 auto-configures pnpm monorepos, verified by bundling with `@makhzan/shared` and `@makhzan/api-client` linked as workspace packages.

## D16 – Validation is schema-per-route, not a global pipe

Nest's global `ValidationPipe` depends on class-validator DTO decorators, which D6 deliberately avoids. "Global validation" is therefore delivered as: a shared `ZodValidationPipe` applied per input, plus the global exception filter that guarantees one error format (`VALIDATION_FAILED` with per-field details). Routes with input must declare a schema; there is no implicit validation of undeclared inputs. Revisit if a global approach becomes worthwhile (e.g. a decorator-driven schema registry).

## D17 – Environment configuration per app

Each app documents its variables in its own `.env.example` (`apps/web`, `apps/admin`, `apps/mobile`) and reads them in one module (`src/config/env.ts`). Only `NEXT_PUBLIC_*` / `EXPO_PUBLIC_*` variables exist in clients, and they are public by definition. `DATABASE_URL` and other secrets exist only in the repo-root `.env` used by the API and database tooling.

## D18 – Core schema design (Phase 3)

Added `RolePermission` (not in the original model list) because roles without a permission mapping are not usable RBAC. Users and businesses are soft-deleted; `User.email` stays reserved after deletion. Business "type" is derived from the presence of `BuyerProfile` / `SupplierProfile` so one company can be both. `User` carries no credential columns; the authentication phase adds them with its own migration. Document files are stored outside the database; only metadata and a unique `storageKey` are kept.

## D19 – CHECK constraints live in migration SQL

Prisma cannot declare CHECK constraints. They are appended by hand to the initial migration, documented in DATABASE.md, and covered by integration tests. They do not cause migration drift.

## D20 – Seed split and safety

Reference data (roles/permissions) is production-safe and separate from sample data. Development sample data refuses to run when `NODE_ENV=production` or the database host is not local, contains no credentials, and uses reserved `.test` addresses. Destructive `db:reset` has the same guard, in addition to Prisma's own AI-agent consent requirement.

## D21 – Database errors map to stable API errors

`AllExceptionsFilter` translates Prisma `P2002` → 409 `ALREADY_EXISTS`, `P2003` → 409 `RELATED_RECORDS_CONFLICT`, `P2025` → 404 `NOT_FOUND`, and initialization failures → 503 `DATABASE_UNAVAILABLE`, without exposing database messages. Services should still validate and check first; this is the safety net.

## D22 – Domain enums are mirrored in `@makhzan/shared`, guarded by a test

Frontends cannot import Prisma, so enums they need are defined as `as const` objects in `@makhzan/shared`. `services/api/src/shared-contract.test.ts` compares every shared enum with the generated Prisma enum and fails on drift. This trades a small, tested duplication for a strict no-Prisma-in-clients boundary.

## D23 – Design tokens are platform-neutral data in `@makhzan/shared`

Colors live once in `designTokens`. `@makhzan/ui` generates `dist/theme.css` (Tailwind v4 `@theme`) from them at build; mobile derives its theme from the same object. Mobile UI components are never shared with web (`@makhzan/ui` is React DOM only; lint forbids React Native there and `@makhzan/ui` in mobile).

## D24 – API client contract

`ApiClient` always returns unwrapped `data` (or `getPage` → `{items, meta}`), throws only typed errors (`ApiError` carries the server code/status/details; `NetworkError`, `TimeoutError`, `AbortedError`, `InvalidResponseError` for client-side failures), applies a default 15 s timeout, and gets credentials only through the `TokenProvider` interface. On HTTP 401 it calls `onUnauthorized` once, then throws. Authentication itself is not implemented.

## D25 – Boundaries are enforced twice

ESLint `no-restricted-imports` (per area, defined in `packages/config/eslint/boundaries.mjs`) catches bad imports; `scripts/check-workspace.mjs` validates the package.json graph (scope, `workspace:*`, cycles, allowed edges, platform lanes, resolvable exports). Both were negative-tested with deliberate violations.

## D26 – Shared Prettier config via package.json

The root `package.json` has `"prettier": "@makhzan/config/prettier"`; the standalone `.prettierrc.json` was removed so there is a single definition. `@makhzan/web` no longer depends on `@makhzan/api-client` until it makes API calls (no unused dependencies).

## D27 – Authentication is stateful-on-revoke JWT + rotating opaque refresh tokens

Pure stateless JWTs cannot be revoked, so access tokens are short-lived (15 min) _and_ tied to a session family that the guard checks, giving immediate logout/password-reset/suspension at the cost of a cheap indexed query. Refresh tokens are opaque, single-use and hashed; reuse revokes the family. Libraries: `jose` (JWT), `@node-rs/argon2` (Argon2id, prebuilt binaries, no install script), `@nestjs/throttler`, `nodemailer`. Roles are never in the token.

## D28 – Account statuses and sign-in policy

`UserStatus` is `PENDING_VERIFICATION | ACTIVE | SUSPENDED | DISABLED` (renamed in place from `PENDING`/`DEACTIVATED`). Only ACTIVE accounts may authenticate: unverified users cannot sign in until they confirm their email (appropriate for B2B counterparties). Status details are revealed only after a correct password.

## D29 – Registration returns 409 for existing emails; recovery endpoints stay opaque

Clear UX and a standard contract for registration, mitigated by a 5/min/IP limit. `forgot-password` and `resend-verification` always answer `202` with identical bodies. Revisit (e.g. "check your email" for both cases) if enumeration becomes a concern.

## D30 – Roles are not accepted at registration

Registration always creates a role-less account; the schema does not even parse role/status fields. BUYER/SUPPLIER capabilities will derive from business membership and onboarding; administrators are provisioned out of band.

## D31 – Web/admin tokens live in server-set httpOnly cookies (BFF pattern)

The API stays cookie-free and token-in-body so mobile and server-side Next code can share one contract; web apps must not keep the refresh token in JavaScript-accessible storage. The Next-side cookie handling is built in the UI phase.

## D32 – Email behind a port; no fake delivery

`EmailProvider` has two implementations: SMTP and `none` (refuses to send and says so). Tests use an in-memory test double; production code has no mock. SMTP delivery is tested against a real local SMTP server.

## D33 – Tests need SWC; env is read at import time

Vitest runs API tests through `unplugin-swc` so Nest's decorator-metadata DI works (esbuild cannot emit it). `ConfigModule.forRoot` validates the environment when `AppModule` is imported, so test helpers set env vars before a dynamic `import()` of the module. `@swc/core`'s install script is denied in `pnpm-workspace.yaml` (it ships prebuilt binaries).

## D34 – Customer web app, role-gated clients and staff dashboards

`apps/web` is now a signed-in app for buyers/suppliers (not only a public site). `RefreshToken.clientType` (`MOBILE`/`WEB`/`ADMIN`) records which app a session belongs to; `assertClientAllowed` maps roles to allowed clients (customers -> MOBILE/WEB, staff -> ADMIN, no role -> none). Registration still assigns no roles (an administrator grants one), so a new web user waits for approval. Both Next apps keep tokens in httpOnly cookies set by server actions, refresh them in `proxy.ts`, and call the API only from the server; cookie names are app-specific because cookies are shared across `localhost` ports. `/admin/*` (all records) and `/me/dashboard` (own records only) are read-only in this step. The session helpers (`lib/session*.ts`, `proxy.ts`, login action) are duplicated between `apps/web` and `apps/admin`; extract a shared package if a third Next app appears. Shared dashboard primitives and the logo palette tokens live in `@makhzan/ui` / `@makhzan/shared`.

## D35 – Business management (Phase 6)

- **Reuse over rewrite.** The existing `Business`, `BusinessMember`, profile, document and audit models were extended (field mapping in `docs/DATABASE.md`), not recreated. `BusinessStatus` is the verification state; `PENDING_VERIFICATION` was renamed `PENDING_REVIEW` in place.
- **New accounts can sign in before they have a role.** Creating (or accepting an invitation to) a business grants the platform role `BUYER`/`SUPPLIER` server-side, derived from the business type. Therefore role-less accounts may use customer clients (`WEB`/`MOBILE`) but never `ADMIN`; staff roles are only granted by administrators. This reverses the stricter rule introduced in D34.
- **Two authorization layers.** Platform role/permission guards (`@RequireRoles`, `@RequirePermissions`) decide _kinds_ of operations (buyer-only, verification admin); `BusinessAccessService` decides _which business_ from the caller's own membership row. Business ids from URLs/bodies are never trusted, and non-members receive the same 404 as for a missing business (no IDOR / existence probing). Platform staff with `business:read` get read-only access.
- **Roles inside a business.** OWNER and ADMIN manage business data, profile, documents and verification; MEMBER is read-only. ADMINs may only invite/modify/remove plain MEMBERs; only OWNERs handle owners/admins; nobody edits their own membership (leaving is allowed); the last active owner is protected.
- **Invitations** target already-registered, active, non-staff accounts (no email invitation flow yet: unknown addresses get a 422, which only business owners/admins can observe). The invitee accepts via `POST /businesses/:id/members/accept`; no access and no platform role until then.
- **Verification is administrator-only and explicit.** Owners can only _submit_; every other transition needs `business:verify`. Approval needs at least one approved document and no pending ones. Nothing is auto-verified. Legal identity fields are locked after submission. Every decision is audited with actor, business and before/after state.
- **Storage port, no storage.** Documents are metadata plus a server-generated `storageKey`; `StorageProvider` (token + `UnconfiguredStorageProvider`) is the seam for the real implementation (signed URLs, scanning) in a later phase. Uploading currently returns 501.
- **Request types in shared, not validators.** `@makhzan/api-client` may only depend on `@makhzan/shared`, so request bodies are plain types in `@makhzan/shared`, and `@makhzan/validators` contains compile-time guards that they stay accepted by the Zod schemas.

## D36 – Separate Buyer and Supplier apps; admin web-only at /admin

Buyers and suppliers are different products, so they ship as two Expo apps: `apps/buyer` and `apps/supplier`. Both are thin shells (routes that re-export screens, `app.json`, one `setAppConfig({ role, appName })` call) over `packages/mobile-core`, which holds all shared React Native code and is consumed as TypeScript source by Metro (no build step). The role fixes the type of business a user creates in that app and filters the businesses shown (a `BOTH` business appears in either); the old `select-role` screen is gone. Bundle ids, URL schemes and Metro ports (8081/8082) are per app. The admin console stays web-only and is served at `<domain>/admin` (`basePath: '/admin'`, with `apps/web` rewriting `/admin/*` to it via `ADMIN_APP_URL`). The server-side session `clientType` is still `MOBILE` for both apps. `apps/web` still contains the customer portal built in Phase 7; its future (marketing site only, or removed) is undecided.

**Update – web is marketing only.** `apps/web` no longer contains the customer portal (login, registration, onboarding, dashboards, session cookies, `proxy.ts`). It is a marketing site (`/`, `/for-buyers`, `/for-suppliers`, `/contact`) with no API calls and no `api-client` dependency. Emailed verification and reset links (`APP_BASE_URL/verify-email?token=…`, `/reset-password?token=…`) still land on small hand-off pages that display the code and point to the apps, because the mobile screens accept the pasted code. App links come from `NEXT_PUBLIC_BUYER_APP_URL` / `NEXT_PUBLIC_SUPPLIER_APP_URL` (empty = "Coming soon"). This supersedes the web part of D34.
