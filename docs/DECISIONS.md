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

## D12 – `AuditLog` is the only model in Phase 1

It is infrastructure required by the architecture rules and lets the migration, generate, and runtime paths be verified end to end. No business models are created before their phase.

## D13 – No Docker requirement

Local development uses a locally installed PostgreSQL. A `docker-compose.yml` can be added later for reproducible onboarding/CI.
