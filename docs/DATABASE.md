# Database

PostgreSQL is the single primary database, accessed exclusively through Prisma ORM **7.10.1** from `packages/database`.

## Ownership

| Concern                        | Location                                        |
| ------------------------------ | ----------------------------------------------- |
| Schema (the only one)          | `packages/database/prisma/schema.prisma`        |
| Migrations                     | `packages/database/prisma/migrations/`          |
| Seed                           | `packages/database/prisma/seed.ts`              |
| Datasource URL, seed command   | `packages/database/prisma.config.ts` (Prisma 7) |
| Generated client (git-ignored) | `packages/database/src/generated/`              |
| Public exports                 | `packages/database/src/index.ts`                |

No other package may contain a Prisma schema or run migrations. Only `services/api` depends on `@makhzan/database`.

## Prisma 7 specifics used here

- Generator `prisma-client` with explicit `output` and `moduleFormat = "cjs"` (the older `prisma-client-js` is not used).
- The connection URL is **not** in `schema.prisma`; it is set in `prisma.config.ts` from `DATABASE_URL`.
- Prisma 7 does not auto-load `.env`; `prisma.config.ts` loads the repo-root `.env` with `dotenv`.
- Runtime connections use the `pg` driver adapter (`@prisma/adapter-pg`) via `createPrismaClient` / `createPrismaAdapter`.
- `prisma` and `@prisma/client` are pinned to exactly `7.10.1`. The npm `latest` tag currently points at an 8.0 release candidate and is deliberately not used.

## Current models

| Model      | Table        | Purpose                                                                                |
| ---------- | ------------ | -------------------------------------------------------------------------------------- |
| `AuditLog` | `audit_logs` | Append-only record of important business operations (actor, action, entity, metadata). |

`AuditLog.actorId` has no foreign key yet because `User` does not exist; the relation is added with the auth phase. Indexes: `(entityType, entityId)`, `actorId`, `createdAt`. IDs are UUID v7 (`@default(uuid(7))`, time-ordered); timestamps are `timestamptz(3)`.

## Rules for future models

- **Money**: `Decimal` with explicit precision (`@db.Decimal(18, 2)` or as needed) and a currency code column – never `Float`.
- **Referential integrity**: every relation has an explicit `onDelete` policy. Default to `Restrict`; use soft-delete (`deletedAt`) for business records that must be retained; `Cascade` only for true child rows.
- **Uniqueness/indexes**: declare unique constraints and indexes for every lookup/filter/sort path used by list endpoints.
- **Inventory**: stock changes happen inside `prisma.$transaction`, using atomic conditional updates (`UPDATE … WHERE quantity >= n`) or row locks, never read-modify-write across requests.
- **Naming**: models `PascalCase`, tables `snake_case` plural via `@@map`, columns `camelCase` mapped as needed.

## Environments

| Environment | Database            | How migrations run                               |
| ----------- | ------------------- | ------------------------------------------------ |
| development | `makhzan_dev`       | `pnpm db:migrate` (creates + applies migrations) |
| test        | separate DB (later) | `prisma migrate deploy`                          |
| production  | managed PostgreSQL  | `pnpm db:deploy` only – never `migrate dev`      |

## Commands (from repo root)

```bash
pnpm db:generate   # regenerate the Prisma client
pnpm db:migrate    # prisma migrate dev  (development only; prompts for a migration name via --name)
pnpm db:deploy     # prisma migrate deploy (CI / production)
pnpm db:seed       # run prisma/seed.ts
pnpm db:studio     # Prisma Studio
```

To name a migration: `pnpm --filter @makhzan/database exec prisma migrate dev --name <name>`.

## Migration history

- `20261111105452_init_audit_log` – creates `audit_logs` and its indexes.
