# Makhzan

B2B agricultural export trading platform connecting Pakistani suppliers and exporters with international wholesale buyers (initially the Gulf).

**Status:** foundation phases complete, including authentication (register, login, refresh rotation, logout, email verification, password reset, RBAC guards). No marketplace features yet.

## Stack

pnpm workspaces · Turborepo · TypeScript (strict) · NestJS · PostgreSQL + Prisma · Next.js + Tailwind · Expo + Expo Router

## Layout

| Path                   | Package                | Responsibility                                           |
| ---------------------- | ---------------------- | -------------------------------------------------------- |
| `apps/buyer`           | `@makhzan/buyer`       | Expo app for buyers (thin shell over mobile-core)        |
| `apps/supplier`        | `@makhzan/supplier`    | Expo app for suppliers (thin shell over mobile-core)     |
| `packages/mobile-core` | `@makhzan/mobile-core` | Shared React Native code for the Buyer and Supplier apps |
| `apps/web`             | `@makhzan/web`         | Public marketing website (also proxies `/admin`)         |
| `apps/admin`           | `@makhzan/admin`       | Web-only admin console, served at `<domain>/admin`       |
| `services/api`         | `@makhzan/api`         | NestJS REST API – owns all business logic                |
| `packages/database`    | `@makhzan/database`    | The only Prisma schema, migrations, seed, client         |
| `packages/shared`      | `@makhzan/shared`      | Shared types and constants                               |
| `packages/validators`  | `@makhzan/validators`  | Shared Zod schemas                                       |
| `packages/api-client`  | `@makhzan/api-client`  | Typed HTTP client for the API                            |
| `packages/ui`          | `@makhzan/ui`          | Shared React UI for web and admin                        |
| `packages/config`      | `@makhzan/config`      | tsconfig, ESLint and Prettier presets                    |
| `docs/`                |                        | Architecture and development documentation               |

## Getting started

```bash
pnpm install
cp .env.example .env          # set DATABASE_URL and JWT_ACCESS_SECRET (openssl rand -base64 48)
createdb makhzan_dev
pnpm db:migrate && pnpm db:seed:reference
pnpm build
pnpm --filter @makhzan/api dev   # http://localhost:4000/api/v1/health · Swagger: /docs
```

**Try the apps locally** (sample data, local database only):

```bash
pnpm db:seed                                    # sample admin / buyer / supplier + a business and a document
pnpm --filter @makhzan/api dev:passwords        # gives those accounts a dev password (see scripts/set-dev-passwords.mjs)
pnpm --filter @makhzan/web dev                  # marketing site http://localhost:3000
pnpm --filter @makhzan/admin dev                # admin console http://localhost:3001  (admin.dev@example.test)
```

**Authentication UI (Phase 7):** the Buyer and Supplier apps and the admin console sign in against the same API (the marketing site has no sign-in). Admin keeps tokens in httpOnly cookies behind a Next.js server (the browser never sees a token); the mobile apps keep them in the OS keychain (`expo-secure-store`). Run commands, API URL setup and how to try registration/login are in [docs/DEVELOPMENT-GUIDE.md](docs/DEVELOPMENT-GUIDE.md#running-the-authentication-uis-phase-7); the session architecture is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#authentication-ui-and-sessions-phase-7).

**Business management (Phase 6):** signed-in customers create a business (`POST /businesses`), complete the buyer or supplier profile, register document metadata and submit for verification; administrators review under `/admin/verification`. Business roles (`OWNER`, `ADMIN`, `MEMBER`), membership permissions, the verification workflow and request examples are in [docs/API.md](docs/API.md#businesses-members-profiles-and-verification); the data model and decisions are in [docs/DATABASE.md](docs/DATABASE.md) and [docs/DECISIONS.md](docs/DECISIONS.md) (D35). File upload is not implemented yet (metadata only).

**Authentication needs two things configured:** a `JWT_ACCESS_SECRET` (required, the API will not start without it) and an email provider for verification/password-reset mail (`EMAIL_PROVIDER=smtp` + SMTP settings; `none` sends nothing). See [docs/API.md](docs/API.md#email-delivery) and the comments in `.env.example`.

Full setup, conventions and troubleshooting: [docs/DEVELOPMENT-GUIDE.md](docs/DEVELOPMENT-GUIDE.md). Design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

pnpm is the only supported package manager.
