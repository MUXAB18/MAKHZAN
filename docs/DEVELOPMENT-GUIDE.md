# Development guide

## Prerequisites

- Node.js ≥ 22.18 (see `.nvmrc`; Expo SDK 58 requires `^22.18 || ^24.11 || ≥26`)
- pnpm 12 (`packageManager` field; enable with `corepack enable`)
- PostgreSQL 16+ running locally (developed against Homebrew PostgreSQL 18). Docker is optional and not required.
- For mobile: Expo Go on a device, or an iOS Simulator / Android emulator.

## First-time setup

```bash
pnpm install
cp .env.example .env            # then edit DATABASE_URL
createdb makhzan_dev            # or any database name you put in DATABASE_URL
pnpm db:migrate                 # applies migrations
pnpm db:seed:reference          # roles & permissions (required for RBAC)
openssl rand -base64 48         # -> paste as JWT_ACCESS_SECRET in .env (required; API refuses to start without it)
pnpm build                      # builds shared packages, generates Prisma client, builds apps
```

`DATABASE_URL` example for Homebrew PostgreSQL with your OS user and no password:
`postgresql://<your-os-user>@localhost:5432/makhzan_dev?schema=public`

## Per-app environment files

```bash
cp apps/web/.env.example apps/web/.env.local
cp apps/admin/.env.example apps/admin/.env.local
cp apps/buyer/.env.example apps/buyer/.env
cp apps/supplier/.env.example apps/supplier/.env
```

Defaults work for local development, so these are optional until you change ports or test on a device. For Expo Go on a **physical phone**, set `EXPO_PUBLIC_API_URL` to your computer's LAN address (for example `http://192.168.1.20:4000`) and add that origin to nothing else: native requests are not subject to CORS. The API must listen on a reachable interface and the phone must be on the same network.

## Authentication setup (local)

1. Set `JWT_ACCESS_SECRET` in `.env` (see above). The API fails fast at boot if it is missing or shorter than 32 characters.
2. To receive verification/reset emails install a mail catcher: `brew install mailpit && mailpit`, then set `EMAIL_PROVIDER=smtp`, `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `EMAIL_FROM="Makhzan <no-reply@makhzan.local>"` in `.env`. Mails appear at http://localhost:8025. Without a provider (`EMAIL_PROVIDER=none`) registration works but no email is sent, so accounts stay `PENDING_VERIFICATION` (for a throwaway local account you may `UPDATE users SET status='ACTIVE' WHERE email='…'`).
3. Register via Swagger (`/docs`) or `curl`, open the emailed link's token, call `POST /auth/verify-email`, then `POST /auth/login`. Swagger's **Authorize** button takes the access token for `/auth/me`.
4. Grant a role locally by inserting into `user_roles` (e.g. `ADMIN` after `pnpm db:seed:reference`).

## Running

```bash
pnpm dev                                 # everything (turbo, persistent)
pnpm --filter @makhzan/api dev           # API only  -> http://localhost:4000/api/v1/health
pnpm --filter @makhzan/web dev           # web       -> http://localhost:3000
pnpm --filter @makhzan/admin dev         # admin     -> http://localhost:3001
pnpm --filter @makhzan/buyer dev         # Buyer Expo app    (Metro :8081, scan QR with Expo Go)
pnpm --filter @makhzan/supplier dev      # Supplier Expo app (Metro :8082)
```

When developing against the shared packages, `pnpm dev` also runs `tsc --watch` in them so apps pick up changes.

## Running the authentication UIs (Phase 7)

Prerequisites: PostgreSQL migrated and seeded (`pnpm db:migrate && pnpm db:seed`), `JWT_ACCESS_SECRET` in `.env`, then `pnpm --filter @makhzan/api dev:passwords` (gives the sample accounts a local password; see `services/api/scripts/set-dev-passwords.mjs`).

| App                     | Command                                                                                                           | URL                                     | Env file                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------- |
| API                     | `pnpm --filter @makhzan/api dev`                                                                                  | http://localhost:4000 (Swagger `/docs`) | root `.env`                                                          |
| Marketing site          | `pnpm --filter @makhzan/web dev`                                                                                  | http://localhost:3000                   | `apps/web/.env.local`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL` |
| Admin                   | `pnpm --filter @makhzan/admin dev`                                                                                | http://localhost:3001                   | `apps/admin/.env.local`: `NEXT_PUBLIC_API_URL`                       |
| Buyer / Supplier (Expo) | `pnpm --filter @makhzan/buyer start` / `@makhzan/supplier start` → press `i`/`a` or scan the QR code with Expo Go | Metro on :8081 / :8082                  | `apps/{buyer,supplier}/.env`: `EXPO_PUBLIC_API_URL`                  |

**API URL for mobile.** `localhost` works in the iOS simulator; the Android emulator needs `http://10.0.2.2:4000`; a physical phone with Expo Go needs your computer's LAN address (e.g. `http://192.168.1.20:4000`) and must be on the same network. Native requests are not subject to CORS. The web apps call the API from their own server, so they need no CORS entry either. The API URL comes only from `EXPO_PUBLIC_API_URL` / `NEXT_PUBLIC_API_URL` (validated at startup). When unset it falls back to `http://localhost:4000`, which is only meant for development: **set it explicitly for every deployed environment** (there is no production URL in the code).

**Try registration and login.**

1. Open the Buyer or Supplier app in Expo Go → _Create account_ → register. With `EMAIL_PROVIDER=none` no email is sent (the UI says so): mark the account verified in the database (`UPDATE users SET status='ACTIVE', "emailVerifiedAt"=now() WHERE email='you@example.com';`) or configure SMTP (Mailpit) and use the emailed link.
2. Sign in → the app sends you to _Set up your business_ (no business yet) → create one → you land on the buyer or supplier placeholder area.
3. Sample accounts: `buyer.dev@example.test` (has a business), `supplier.dev@example.test`, `admin.dev@example.test` (admin console only). Customers are refused by the admin console and staff by the customer apps, with a clear message.
4. Password reset: _Forgot password_ → the emailed link opens `/reset-password?token=…`.
5. Mobile: the same flow; the verification and reset screens accept the code from the email.

**Session testing.** To see session-expiry handling, revoke a session in the database while signed in (`UPDATE refresh_tokens SET "revokedAt"=now() WHERE "userId"=…;`) and reload: web/admin go to `/login?reason=expired`, mobile returns to the welcome screen with a notice.

**Real-backend check.** `scripts/e2e-auth.mjs` drives the shared `SessionManager` against a running API and the real database (sign-in, wrong password, unverified, wrong client, rotation and reuse detection, silent refresh, restore, logout, revocation, suspension). Start the API with `RATE_LIMIT_ENABLED=false node services/api/dist/main.js` (after `pnpm build`), then `node scripts/e2e-auth.mjs`. It creates and deletes one throwaway account and refuses non-local databases.

**Expo Go.** The mobile app uses only modules bundled with Expo Go (`expo-router`, `expo-secure-store`, `expo-linking`, `react-native-screens`, `react-native-safe-area-context`) and no custom native code, so no development build is required. `pnpm --filter @makhzan/mobile export:check` bundles the app with Metro/Hermes for iOS and must pass; running it on a device or simulator is a manual step (see the Phase 7 report for what was and was not checked).

## Quality gates

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm format:check        # pnpm format to fix
pnpm check:workspace     # dependency graph, boundaries, exports (run after pnpm build)
```

## Conventions

- Strict TypeScript; `any` is a lint error. `import type` for type-only imports (except in `services/api`, where Nest DI needs value imports).
- Prettier: single quotes, semicolons, trailing commas, width 100.
- In `services/api`, relative imports end in `.js`.
- Add business logic to the API only. If two clients need the same rule, it belongs in the backend.
- New env variable → add it to `.env.example`, the Zod schema in `services/api/src/config/env.ts`, and document it.
- New package dependency → declare it in the package that uses it (pnpm isolates dependencies).
- pnpm blocks dependency install scripts; allow one only via `allowBuilds` in `pnpm-workspace.yaml` after review.

## Where does new code go?

| I need to…                                        | Put it in                                                                                                            |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| a type/enum/constant used by API **and** a client | `@makhzan/shared` (and, for enums, mirror the Prisma enum; `services/api/src/shared-contract.test.ts` checks parity) |
| validate request input or a form                  | `@makhzan/validators` (reuse `emailSchema`, `decimalStringSchema`, `listQuerySchema`…)                               |
| call the backend                                  | `@makhzan/api-client` (`ApiClient`); supply a `TokenProvider` once auth exists                                       |
| a web/admin UI primitive                          | `@makhzan/ui` (React DOM only; add a test)                                                                           |
| a mobile UI component                             | `packages/mobile-core/src/components` (never in `@makhzan/ui`)                                                       |
| a color/spacing token                             | `designTokens` in `@makhzan/shared`; web picks it up on `pnpm build` via the generated `theme.css`                   |
| a business rule                                   | `services/api` - never in a client                                                                                   |

Money is always a decimal **string** on the wire (`DecimalString`), never a number.

## Adding a feature module (pattern)

1. Models in `packages/database/prisma/schema.prisma` → `pnpm --filter @makhzan/database exec prisma migrate dev --name <name>`.
2. Zod schemas in `packages/validators`, response types in `packages/shared`.
3. `services/api/src/modules/<feature>/` with module, controller, service (+ tests); register in `AppModule`.
4. Add client methods to `packages/api-client`.
5. Update `docs/API.md`, `docs/DATABASE.md`, and `docs/DECISIONS.md` if a convention changed.

## Troubleshooting

- _Prisma client missing / type errors in API_: run `pnpm db:generate` (or `pnpm build`).
- _"Invalid environment configuration" at API boot_: the message lists the invalid variables; check `.env`.
- _Metro can't resolve `@makhzan/shared`_: run `pnpm build` so `dist/` exists.
- _Peer warning `react-dom@19.3.1 wants react ^19.3.1` in mobile_: Expo SDK 58 pins `react@19.3.0`; the warning comes from an optional `react-dom` peer and is not used by the native app.

## Google sign-in (optional)

The mobile apps show "Continue with Google" on the sign-in and sign-up screens. It works once you add OAuth client IDs:

1. In Google Cloud Console, create OAuth client IDs: a **Web** client, plus **iOS** and/or **Android** clients for development or production builds (bundle ids `com.makhzan.buyer` / `com.makhzan.supplier`).
2. API (`.env` at the repo root): `GOOGLE_CLIENT_IDS=<web id>,<ios id>,<android id>`. The API only accepts ID tokens issued for these clients and requires a verified Google email. First-time Google users get an active account with no roles, like email sign-ups.
3. Apps (`apps/buyer/.env`, `apps/supplier/.env`): `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`. These are public identifiers, not secrets.
4. Restart the API and Metro. Without these, the button shows a short "not switched on yet" note.

Google sign-in does not work inside Expo Go on a phone (Google requires a redirect scheme that Expo Go cannot provide); use a development build (`npx expo run:ios`).
