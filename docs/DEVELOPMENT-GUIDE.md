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
pnpm db:migrate                 # applies migrations (development)
pnpm build                      # builds shared packages, generates Prisma client, builds apps
```

`DATABASE_URL` example for Homebrew PostgreSQL with your OS user and no password:
`postgresql://<your-os-user>@localhost:5432/makhzan_dev?schema=public`

## Running

```bash
pnpm dev                                 # everything (turbo, persistent)
pnpm --filter @makhzan/api dev           # API only  -> http://localhost:4000/api/v1/health
pnpm --filter @makhzan/web dev           # web       -> http://localhost:3000
pnpm --filter @makhzan/admin dev         # admin     -> http://localhost:3001
pnpm --filter @makhzan/mobile dev        # Expo dev server (scan QR with Expo Go)
```

When developing against the shared packages, `pnpm dev` also runs `tsc --watch` in them so apps pick up changes.

## Quality gates

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm format:check        # pnpm format to fix
```

## Conventions

- Strict TypeScript; `any` is a lint error. `import type` for type-only imports (except in `services/api`, where Nest DI needs value imports).
- Prettier: single quotes, semicolons, trailing commas, width 100.
- In `services/api`, relative imports end in `.js`.
- Add business logic to the API only. If two clients need the same rule, it belongs in the backend.
- New env variable → add it to `.env.example`, the Zod schema in `services/api/src/config/env.ts`, and document it.
- New package dependency → declare it in the package that uses it (pnpm isolates dependencies).
- pnpm blocks dependency install scripts; allow one only via `allowBuilds` in `pnpm-workspace.yaml` after review.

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
