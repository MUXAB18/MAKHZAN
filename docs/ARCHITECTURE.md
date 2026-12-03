# Architecture

Makhzan is a B2B agricultural export trading platform connecting Pakistani suppliers/exporters with international (initially Gulf) wholesale buyers.

> **Status: foundation, authentication, admin/customer web apps and Phase 6 (business and membership management, verification workflow) are implemented.** Marketplace features (products, purchase requests, quotations, orders, chat, payments, warehouse inventory) are not.

## System overview

```
 apps/buyer, apps/supplier (Expo)   apps/web (Next.js)   apps/admin (Next.js, /admin)
         \ via packages/mobile-core
        \                    |                    /
         \------- packages/api-client ----------/        (typed HTTP only)
                             |
                      services/api (NestJS)      <- ALL business logic lives here
                             |
                      packages/database          <- Prisma schema, migrations, client
                             |
                        PostgreSQL
```

See [Shared packages](#shared-packages) and [Dependency rules](#dependency-rules) below.

## API modules

`services/api/src/modules/` (each: controller → service → Prisma; business logic only in services):

| Module                   | Responsibility                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `auth`, `email`, `audit` | Sessions, client-type rules, mail port, append-only audit writer (`AuditService`, optional `businessId`)                  |
| `businesses`             | Business CRUD for members; **`BusinessAccessService`** = the one place that resolves "may this user act on this business" |
| `business-members`       | Invite / accept / change role / remove, with owner/admin hierarchy and last-owner protection                              |
| `buyers`, `suppliers`    | Side-specific profiles (platform role **and** business membership required)                                               |
| `business-verification`  | Document metadata, submission, administrator review (state machine, audited)                                              |
| `storage`                | `StorageProvider` port + placeholder implementation (no files yet)                                                        |
| `admin`, `me`            | Read-only staff listings; the signed-in customer's own dashboard data                                                     |

Authorization is layered: guards decide by platform role/permission, services decide by business membership. See [API.md](API.md#businesses-members-profiles-and-verification) and DECISIONS D35.

## Principles

1. **Business logic only in the backend.** Clients render and call the API; they never duplicate rules.
2. **Clients never touch the database.** Only `services/api` imports `@makhzan/database`.
3. **One schema, one database, one migration history** – owned by `packages/database`.
4. **Single source of truth for contracts.** Request validation is a Zod schema in `@makhzan/validators`, used by the API's `ZodValidationPipe` and available to clients; response shapes are typed in `@makhzan/shared`.
5. **Modular monolith.** No microservices. Features are NestJS modules under `services/api/src/modules/<feature>`.
6. **Secrets stay server-side.** Only `services/api` and `packages/database` read `.env`. Frontends have no access to `DATABASE_URL`; only deliberately public `NEXT_PUBLIC_*` / `EXPO_PUBLIC_*` values may ever reach them.

## Shared packages

| Package               | Contains                                                                                                                                                                                                                                                                                                                                                                         | Runtime deps         | Used by                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ----------------------- |
| `@makhzan/shared`     | API envelope and pagination types, business/profile/document/verification views and request types, business-level permission table, `buildPaginationMeta`/`offsetFor`, domain enums (mirroring Prisma), `ApiErrorCode`/`ClientErrorCode`, common aliases (`Id`, `DecimalString`…), platform-neutral **design tokens**                                                            | none                 | everything              |
| `@makhzan/validators` | Zod: `idSchema`, `emailSchema` (lower-cased), `countryCodeSchema`, `currencyCodeSchema`, `phoneSchema` (E.164), `decimalStringSchema` (money as strings), `paginationQuerySchema`, `listQuerySchema` (sort allow-list), form helpers (`requiredText`, `optionalField`, `contactDetailsSchema`, `fieldErrors`), env utilities (`parseEnv`, `commaSeparatedList`, `baseUrlSchema`) | zod, shared          | api, web, admin, mobile |
| `@makhzan/api-client` | `ApiClient` (get/post/put/patch/delete/`getPage`/`health`), configurable `timeoutMs`, `TokenProvider` (bearer token + `onUnauthorized`), query serialization, typed errors (`ApiError`, `NetworkError`, `TimeoutError`, `AbortedError`, `InvalidResponseError`)                                                                                                                  | shared               | web, admin, mobile      |
| `@makhzan/ui`         | **React DOM only.** `Button`, `Input`, `Label`, `FormField`, `Badge`, `Card`, `Spinner`, `PageShell`, `cn`; `@makhzan/ui/theme.css` (Tailwind v4 `@theme`, generated from the shared tokens at build)                                                                                                                                                                            | shared; react (peer) | web, admin              |
| `@makhzan/config`     | `tsconfig/*` presets, ESLint flat config (TypeScript, react-hooks, **package-boundary rules**), Prettier config                                                                                                                                                                                                                                                                  | -                    | every package (dev)     |
| `@makhzan/database`   | Prisma schema, migrations, seed, generated client, adapter factory                                                                                                                                                                                                                                                                                                               | Prisma, pg           | api only                |

**Single source of truth, no copying.** Enums exist in Prisma and in `@makhzan/shared` (clients cannot import Prisma); a test in `services/api` fails if they drift. Brand colors exist once, in `designTokens`: web gets them through the generated `theme.css`, mobile builds its `StyleSheet` theme from the same object. Mobile UI components stay in `apps/mobile`; `@makhzan/ui` must never contain React Native.

## Dependency rules

```
                    ┌─────────────┐
   apps/web ──────► │             │
   apps/admin ────► │  ui (DOM)   │──► shared
                    └─────────────┘
   apps/admin, mobile-core ──► api-client ──► shared
   apps/web, admin, mobile-core ──► validators ──► shared
   apps/buyer, apps/supplier ──► mobile-core               (never ui)
   services/api ─► database, validators, shared            (never ui, api-client)
   shared, database, config: no workspace dependencies
```

Allowed internal dependencies (`scripts/check-workspace.mjs` is the source of truth):

| Package                          | May depend on                              |
| -------------------------------- | ------------------------------------------ |
| `shared`, `database`, `config`   | nothing                                    |
| `validators`, `api-client`, `ui` | `shared`                                   |
| `api`                            | `database`, `shared`, `validators`         |
| `web`, `admin`                   | `shared`, `ui`, `validators`, `api-client` |
| `mobile-core`                    | `shared`, `validators`, `api-client`       |
| `buyer`, `supplier`              | `mobile-core`                              |

Platform lanes: Prisma only in `database`; React Native/Expo only in `mobile-core`, `buyer`, `supplier`; Next.js only in `web`/`admin`; NestJS only in `api`; `@makhzan/api` is never imported by anyone.

**Enforcement (automatic, fails CI-style checks):**

- `pnpm lint` – ESLint `no-restricted-imports` per area (e.g. an app importing `@makhzan/database`, mobile importing `@makhzan/ui`, `services/api` importing `@makhzan/ui`, `shared` importing `react`).
- `pnpm check:workspace` – package.json graph: `@makhzan/` scope, `workspace:*` protocol, no cycles, no forbidden edges, platform lanes, and every package's exports resolve from each consumer (run after `pnpm build`).
- Turborepo refuses cyclic task graphs; pnpm's isolated `node_modules` makes undeclared imports fail to compile.

Not covered: circular imports _inside_ one package (small packages; add `madge` or `import/no-cycle` if a package grows).

## Authentication and authorization

Implemented entirely in `services/api/src/modules/auth` (clients only call the API). Details of the protocol are in [API.md](API.md#authentication).

```
request ─► ThrottlerGuard ─► JwtAuthGuard ─► AuthorizationGuard ─► controller
            rate limit        verify JWT        @RequirePermissions
                              session live?     @RequireRoles
                              load user + roles
                              status ACTIVE?
```

| Component                      | Responsibility                                                                                                                                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AuthController`               | HTTP + Zod validation (`@makhzan/validators`) + per-route rate limits; no logic                                                                                                                          |
| `AuthService`                  | Use cases: register, login, refresh, logout, verify email, resend, forgot/reset password                                                                                                                 |
| `SessionsService`              | Refresh-token families: issue, rotate (atomic), reuse detection, revoke, liveness check                                                                                                                  |
| `TokenService`                 | Access JWTs (`jose`, HS256, `iss`/`aud`/`jti`/`exp`); opaque tokens; SHA-256 hashing                                                                                                                     |
| `PasswordService`              | Argon2id hash/verify; timing equalisation for unknown accounts                                                                                                                                           |
| `AccountTokensService`         | Single-use email-verification and password-reset tokens                                                                                                                                                  |
| `AuthMailer` + `EmailProvider` | Builds links/messages; sends through the provider port (SMTP or disabled)                                                                                                                                |
| `AuditService`                 | Writes `AuditLog` rows (`auth.register`, `auth.login`, `auth.login_failed`, `auth.logout`, `auth.email_verified`, `auth.password_reset_requested`, `auth.password_reset`, `auth.refresh_reuse_detected`) |

Design properties: **secure by default** (global guard; opt out with `@Public()`); **identity from the token, authority from the database** (roles, permissions and status re-read per request, so changes apply instantly); **server-side session state** (refresh families make logout/revocation real even for already-issued access tokens); **no account enumeration** on forgot/resend and uniform login failures; **tokens stored only as hashes**; **PII-free logs**.

Known limits (documented, accepted for now): in-memory rate-limit counters (single instance); two small DB reads per authenticated request; sliding 30-day refresh lifetime with no absolute cap; no MFA, no OAuth/SSO, no per-account lockout beyond IP rate limits.

## Authentication UI and sessions (Phase 7)

All three applications use the same backend contracts (`@makhzan/api-client` + `@makhzan/validators` form schemas + `@makhzan/shared` types). They differ only in _where the tokens live_:

| App                                  | Tokens live in                                                                                                                                                                                                   | Why                                                                                                                                                                                                                 |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/admin` (Next.js)               | **httpOnly, SameSite=Lax cookies** (`Secure` in production) set by the Next.js server; the browser never sees an access or refresh token and never calls the API itself                                          | A backend-for-frontend: server actions and server components call the API with the cookie's token. No cookie endpoints were added to the API; the API still speaks bearer tokens and the Next.js server translates. |
| `apps/buyer`, `apps/supplier` (Expo) | **OS keychain** via `expo-secure-store` (iOS Keychain / Android Keystore, `WHEN_UNLOCKED_THIS_DEVICE_ONLY`); in memory inside `SessionManager` while the app runs. Never AsyncStorage, never zustand/React state | Native apps have no httpOnly cookies; the keychain is the standard secure store.                                                                                                                                    |

**Admin flow.** `proxy.ts` (Next 16's middleware) runs before every page: with no cookies it sends visitors of protected routes to `/login`; with only the refresh cookie left (the access cookie expires 30 s before its JWT) it rotates the refresh token (`/auth/refresh`) and re-issues both cookies for that very request; if the API _rejects_ the refresh token (revoked, expired, reused, suspended) it clears the cookies and redirects to `/login?reason=expired`; if the API is merely unreachable the cookies are kept. Server components then call `/auth/me` (roles and permissions are re-read from the database on every request, so revocation and demotion apply at once). Login, registration, reset and logout are **server actions**: they validate again with the shared Zod schemas (the browser is never trusted), call the API, set/clear cookies, and return a typed `ActionResult` with a _friendly_ message (`toUserError`; raw server text of 5xx responses is never shown). Logout calls `/auth/logout` (revokes the server-side session family) and always clears the cookies.

**Admin gate.** The API only issues `ADMIN` sessions to staff accounts. Every admin page additionally calls `requireUser()`, which checks on the server that the account has a staff role, no customer role, and at least one permission (`lib/staff.ts`); otherwise it redirects to `/login?reason=forbidden`. No client-side role check is trusted. The API enforces permissions on every `/admin/*` route regardless.

**Mobile flow.** `SessionManager` (in `@makhzan/api-client`) owns sign-in, silent refresh (single-flight: refresh tokens rotate, so concurrent requests share one refresh), restoration, and sign-out. A refresh the server rejects ends the session (the welcome screen explains why); a refresh that fails because the device is offline does not. The zustand `useSessionStore` only holds _state_ (`restoring | signed-in | signed-out | offline`, the user, the UI-only role intent and selected business). Expo Router groups `(auth)` and `(app)` redirect on that state (`lib/route.ts`); the root `index` shows a loading or offline-retry screen while the session is restored.

**Design system.** Tokens (primary #174D35, canvas #F7F8F4, accent #D9A441, ink #202820, muted #718078) live once in `designTokens` (`@makhzan/shared`); `@makhzan/ui/theme.css` (Tailwind) and `apps/mobile/src/theme` are generated/derived from them. Web components: `@makhzan/ui` (`TextField`, `PasswordField`, `Button`, `Alert`/`FormError`/`SuccessMessage`, `AuthLayout`, `RoleCard`, `CheckboxField`, `Spinner`); mobile equivalents in `apps/mobile/src/components/ui`.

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
- **Audit**: important business operations must write an audit record (an `AuditLog` model is added with the first operation that needs it).

## Frontends

- **web**: a static-style marketing site (no sign-in, no API calls). Emailed verification/reset links land on `/verify-email` and `/reset-password`, which show the code and send the user to their app. It also rewrites `/admin/*` to the admin app.
- **admin**: Next.js 16 (App Router, Turbopack), Tailwind CSS 4, shared `@makhzan/ui` (`globals.css` imports `@makhzan/ui/theme.css` and scans `packages/ui/src` via `@source`). Public env is validated with `parseEnv` from `@makhzan/validators`. Admin's overview reads live backend status through `@makhzan/api-client` (server component, degrades gracefully when the API is down).
- **buyer / supplier**: two separate Expo apps (SDK 58, Expo Router, Expo-Go compatible, no custom native modules), each a thin shell over `packages/mobile-core` that fixes its role with `setAppConfig({ role, appName })`. Each has its own bundle id and URL scheme and shows only businesses of its side. **admin** is web-only and served at `<domain>/admin` (`basePath: '/admin'`, proxied by `apps/web`).

## Build model

Shared libraries compile to `dist/` (CommonJS + `.d.ts`) with `tsc`; consumers import the built output. Turborepo orders tasks (`^build`). `packages/database` runs `prisma generate` as part of its build. The API is ESM and consumes those CommonJS packages. See [DECISIONS.md](DECISIONS.md).

## Out of scope for now

Authentication/authorization, product listings, purchase requests, quotations, negotiations, samples, orders, inventory, inspections, export documentation, shipments, payments, warehouse and support tooling. Each will be a later phase with its own Prisma models, API module and docs update.
