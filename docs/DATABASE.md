# Database

PostgreSQL is the single primary database, accessed exclusively through Prisma ORM **7.10.1** from `packages/database`.

## Ownership

| Concern                        | Location                                         |
| ------------------------------ | ------------------------------------------------ |
| Schema (the only one)          | `packages/database/prisma/schema.prisma`         |
| Migrations                     | `packages/database/prisma/migrations/`           |
| Seed                           | `packages/database/prisma/seed.ts` + `seed/`     |
| Datasource URL, seed command   | `packages/database/prisma.config.ts` (Prisma 7)  |
| Destructive-command guard      | `packages/database/scripts/assert-local-dev.mjs` |
| Generated client (git-ignored) | `packages/database/src/generated/`               |
| Client factory + exports       | `packages/database/src/client.ts`, `index.ts`    |

No other package may contain a Prisma schema or run migrations. Only `services/api` depends on `@makhzan/database` (enforced by ESLint, see DECISIONS D14). The API consumes the client through `PrismaService` (`services/api/src/database/`), a single global provider; frontends never connect to the database.

## Prisma 7 specifics used here

- Generator `prisma-client` with explicit `output` and `moduleFormat = "cjs"` (the older `prisma-client-js` is not used).
- The connection URL is **not** in `schema.prisma`; it is set in `prisma.config.ts` from `DATABASE_URL`.
- Prisma 7 does not auto-load `.env`; `prisma.config.ts` loads the repo-root `.env` with `dotenv` (and the seed/guard scripts do the same). In CI/production, variables come from the platform.
- Runtime connections use the `pg` driver adapter (`@prisma/adapter-pg`) via `createPrismaClient` / `createPrismaAdapter`.
- `prisma`, `@prisma/client` and `@prisma/adapter-pg` are pinned to exactly `7.10.1` (npm `latest` is an 8.0 release candidate; see DECISIONS D2).
- `prisma migrate dev` / `reset` do **not** run the seed automatically in this version; our `reset` script seeds explicitly.
- `prisma migrate reset` refuses to run when invoked by an AI coding agent unless the user gives explicit written consent. This is a Prisma safeguard and must not be bypassed.

## Models

| Model              | Table                | Purpose                                                                   |
| ------------------ | -------------------- | ------------------------------------------------------------------------- |
| `User`             | `users`              | A person who can sign in. No credentials yet (added by the auth phase).   |
| `Role`             | `roles`              | Named permission set (`BUYER`, `SUPPLIER`, `ADMIN`, …); `key` is unique.  |
| `Permission`       | `permissions`        | Single capability keyed `resource:action`.                                |
| `RolePermission`   | `role_permissions`   | Join: permissions granted by a role (needed to make RBAC usable).         |
| `UserRole`         | `user_roles`         | Join: roles held by a user; records who assigned it.                      |
| `Business`         | `businesses`         | A trading company: type, verification workflow state; soft-deleted.       |
| `BusinessMember`   | `business_members`   | User ↔ business membership: business-level role, status, join date.       |
| `BuyerProfile`     | `buyer_profiles`     | 1:1 buyer details (commodities, destination countries, monthly volume).   |
| `SupplierProfile`  | `supplier_profiles`  | 1:1 supplier details (experience, commodities, capacity, markets, certs). |
| `BusinessDocument` | `business_documents` | Compliance/KYC document **metadata**; the file lives in object storage.   |
| `AuditLog`         | `audit_logs`         | Append-only record of important operations.                               |

Enums (database enum types): `UserStatus`, `BusinessStatus`, `BusinessType`, `BusinessMemberRole`, `MembershipStatus`, `DocumentType`, `DocumentStatus`, `ClientType`.

```
User ─< UserRole >─ Role ─< RolePermission >─ Permission
User ─< BusinessMember >─ Business ─┬─ 1:1 BuyerProfile
                                    ├─ 1:1 SupplierProfile
                                    └─< BusinessDocument >─ User (uploader / reviewer)
AuditLog >─ User (actor, optional) · AuditLog >─ Business (optional, for per-business history)
User ─< RefreshToken · User ─< EmailVerificationToken · User ─< PasswordResetToken
```

A business declares its side in `Business.type` (`BUYER`, `SUPPLIER` or `BOTH`); the matching profile(s) are created afterwards. Access to business data is scoped through `BusinessMember`; platform-wide capabilities come from `UserRole` → `Role` → `Permission`.

### Conventions

- **IDs**: UUID v7 (`@default(uuid(7))`, `@db.Uuid`), time-ordered.
- **Timestamps**: `timestamptz(3)`; explicit `createdAt` / `updatedAt` on every model (pure log/join rows that never change omit `updatedAt`: `RolePermission`, `AuditLog`).
- **Money / quantities**: `Decimal` (`Decimal(18,2)` for currency amounts, `Decimal(14,2)` for tonnes). Currency is an explicit ISO 4217 code, upper-case. Never `Float`.
- **Countries**: ISO 3166-1 alpha-2, upper-case, `char(2)`.
- **Tables** `snake_case` plural via `@@map`; columns keep Prisma's `camelCase`.
- **Emails** are stored lower-case; the application must normalize before writing and the database rejects anything else.

### Indexes and uniqueness

Every foreign key used for lookups is indexed. Notable constraints: `users.email` unique (reserved even after soft delete), `roles.key`, `permissions.key`, `(country, registrationNumber)` unique per business (NULLs allowed), `(businessId, userId)` unique membership, `businessId` unique on both profiles (enforces 1:1), `business_documents.storageKey` unique, composite primary keys on `user_roles` and `role_permissions`. List/filter paths are indexed (`status`, `country`, `legalName`, `deletedAt`, `expiresAt`, `createdAt`, `(entityType, entityId)`).

### Deletion policies

| Relation                                                         | Policy                    | Why                                                      |
| ---------------------------------------------------------------- | ------------------------- | -------------------------------------------------------- |
| `User`, `Business`                                               | soft delete (`deletedAt`) | Preserve history and reserved identifiers.               |
| `UserRole.user`, `RolePermission.*`                              | Cascade                   | Pure join rows.                                          |
| `UserRole.role`                                                  | Restrict                  | A role in use cannot be deleted.                         |
| `BusinessMember.business`, `BuyerProfile`, `SupplierProfile`     | Cascade                   | Cannot exist without the business.                       |
| `BusinessMember.user`                                            | Restrict                  | A user who belongs to a business cannot be hard-deleted. |
| `BusinessDocument.business` / `.uploadedBy`                      | Restrict                  | Compliance records are retained.                         |
| `RefreshToken`, `EmailVerificationToken`, `PasswordResetToken`   | Cascade                   | Ephemeral credentials die with their user.               |
| `*.assignedBy`, `*.verifiedBy`, `*.reviewedBy`, `AuditLog.actor` | SetNull                   | History survives removal of the acting user.             |

### Hand-written CHECK constraints

Prisma's schema language cannot express CHECK constraints, so they live in the migration SQL (`20261111111224_init_core_identity_business/migration.sql`) and are **not** visible in `schema.prisma`: lower-case emails, upper-case country/currency codes, non-negative money/capacity/size, and `expiresAt > issuedAt` on documents. Prisma ignores them when diffing, so they do not cause drift (verified with `prisma migrate diff`), but any future squash/regeneration of migrations must keep them. Integration tests cover them.

### Business management model (Phase 6)

The requested model was mapped onto the existing schema instead of duplicating it:

| Requested                                                                                                           | Implemented as                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User.name`, `accountStatus`                                                                                        | `User.fullName`, `User.status` (`UserStatus`)                                                                                                                  |
| `Business.displayName`, `address`                                                                                   | `Business.tradeName`, `Business.addressLine` (API names: `displayName`, `address`)                                                                             |
| `businessType`                                                                                                      | `Business.type` (`BusinessType`: `BUYER`, `SUPPLIER`, `BOTH`)                                                                                                  |
| `verificationStatus`                                                                                                | `Business.status` (`BusinessStatus`: `NOT_SUBMITTED`, `PENDING_REVIEW`, `UNDER_REVIEW`, `VERIFIED`, `REJECTED`, `SUSPENDED`)                                   |
| rejection reason / who decided                                                                                      | `Business.rejectionReason`, `reviewedAt`, `reviewedById` (renamed from `verifiedAt/ById`, they also record rejections), `submittedAt`                          |
| `BusinessMember.membershipStatus`, `joinedAt`                                                                       | `status` (`MembershipStatus`: `INVITED`, `ACTIVE`, `SUSPENDED`), `joinedAt` (null until accepted), `invitedById`                                               |
| `BusinessRole`                                                                                                      | `BusinessMemberRole` (`OWNER`, `ADMIN`, `MEMBER`)                                                                                                              |
| `BusinessDocument.documentType`, `verificationStatus`, `uploadedAt`                                                 | `type` (`DocumentType`), `status` (`DocumentStatus`), `createdAt`; `reviewedAt/ById`, `rejectionReason` exist                                                  |
| `AuditLog.actorUserId`, `businessId`                                                                                | `AuditLog.actorId`, new nullable `businessId` (FK `SetNull`, indexed with `createdAt`)                                                                         |
| Buyer: `destinationCountries`, `monthlyPurchaseVolume`, `preferredCommodities`, `purchaseRequirements`              | `targetMarkets` renamed to `destinationCountries`; the other three added (tonnes per month, commodities are free text until the catalogue phase)               |
| Supplier: `exportExperience`, `availableCommodities`, `monthlySupplyCapacity`, `operatingMarkets`, `certifications` | `exportMarkets` renamed to `operatingMarkets`; `exportExperienceYears`, `availableCommodities`, `monthlySupplyCapacity` (tonnes/month), `certifications` added |

Legacy columns `buyer_profiles.annualPurchaseVolume` and `supplier_profiles.annualCapacityTonnes` are **kept but unused by the API**, so no existing data is lost. Drop them in a later contract migration once confirmed obsolete.

Additional integrity rules (hand-written SQL in `20261112110100_business_management`): a company name is unique per country, case-insensitively, among non-deleted businesses (partial expression index `businesses_country_legal_name_live_key`); a `REJECTED`/`SUSPENDED` business must carry a `rejectionReason`; monthly volume/capacity are non-negative; export experience is between 0 and 100. Document **files are never stored in PostgreSQL**: only metadata and a server-generated opaque `storageKey` (see the storage port in `docs/ARCHITECTURE.md`).

Multi-step writes (business + OWNER membership + platform role + audit entry; membership changes; verification decisions) run in one transaction. Membership and verification changes first take a row lock on the business (`SELECT … FOR UPDATE`) so rules such as "keep one active owner" and the status transition table cannot race.

### Marketplace model (`20261203171919_marketplace`)

`products` (a supplier business's listings; price range per MT, MOQ in MT, lead time), `quotations` (a buyer business's request and the supplier's priced answer), `orders` (created when a quotation is accepted; price terms are copied; `orderNumber` is an autoincrement shown as `MK-<n>`), `conversations` (one per buyer/supplier pair) with `messages`, and `notifications` (per user). Trading parties are **businesses**, never users; users are only "who acted". Foreign keys to businesses/products are `RESTRICT` (soft-delete products instead of removing them). CHECK constraints guard prices, quantities, lead times, a priced quotation always carrying its price and expiry, non-blank messages, and a business not conversing with itself. A `QUOTED` quotation whose `validUntil` has passed is **reported** as `EXPIRED` by the API (no background job).

### Not yet modeled (later phases)

Inventory/warehouses, inspections, shipment tracking details, payments, product images, reviews/ratings. Each arrives with its own phase and migration. (Products, quotations, orders, chat and notifications are modelled: see below.) Auth events are audited through `AuditService`; other modules should do the same.

## Seed data

`prisma/seed.ts` has two modes, both idempotent (upserts only; nothing is ever deleted):

| Command                  | Seeds                                                                                                                                                                                                     | Allowed where                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `pnpm db:seed:reference` | 6 system roles, 9 permissions, role→permission mapping. **No users.**                                                                                                                                     | Any environment, including production.                                                                  |
| `pnpm db:seed`           | Reference data **plus** sample dev data: 3 users (`*.dev@example.test`), 2 fictional businesses (one verified buyer, one supplier pending review) with profiles and memberships, 1 document metadata row. | Local only: refuses if `NODE_ENV=production` or the database host is not `localhost`/`127.0.0.1`/`::1`. |

There are no passwords, administrator credentials or real data in any seed. Sample users cannot sign in (authentication does not exist yet). When auth arrives, the first production administrator must be created through an explicit, audited, one-time procedure with a secret supplied at run time, never committed.

The initial role→permission mapping is a starting point; `BUYER` and `SUPPLIER` hold no platform permissions because their access derives from business membership.

## Commands (from the repo root)

| Command                                   | What it does                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `pnpm db:validate`                        | `prisma validate` – check the schema                                                             |
| `pnpm db:generate`                        | `prisma generate` – regenerate the client (also part of `pnpm build`)                            |
| `pnpm db:migrate`                         | `prisma migrate dev` – create (if the schema changed) and apply migrations; **development only** |
| `pnpm db:migrate:create --name <name>`    | `prisma migrate dev --create-only` – create a migration without applying (to hand-edit SQL)      |
| `pnpm db:status`                          | `prisma migrate status` – applied vs pending                                                     |
| `pnpm db:deploy`                          | `prisma migrate deploy` – apply pending migrations (CI / production)                             |
| `pnpm db:seed` / `pnpm db:seed:reference` | See Seed data                                                                                    |
| `pnpm db:reset`                           | **Destroys all data.** Guarded (local DB only, not production) → `migrate reset --force` → seed  |
| `pnpm db:studio`                          | Prisma Studio, to inspect data                                                                   |

Use `psql "$DATABASE_URL"` for ad-hoc inspection.

## Environments

| Environment | Database                  | How the schema changes                                          |
| ----------- | ------------------------- | --------------------------------------------------------------- |
| development | local `makhzan_dev`       | `pnpm db:migrate`; `pnpm db:reset` to start over                |
| test        | separate database (later) | `pnpm db:deploy`                                                |
| production  | managed PostgreSQL        | `pnpm db:deploy` only. Never `migrate dev`, `reset` or dev seed |

Integration tests (`packages/database/src/*.integration.test.ts`) run against `DATABASE_URL`, create uniquely tagged rows, and clean up after themselves. They are skipped when `DATABASE_URL` is unset. Point them at a dedicated test database, never at production.

## Production migration process

1. **Author**: change `schema.prisma` → `pnpm db:migrate:create --name <verb_noun>` → review (and hand-edit) the generated SQL → `pnpm db:migrate` locally → commit schema **and** the migration folder together. Never edit a migration that has been applied anywhere shared.
2. **Review**: a migration PR must show the SQL. Destructive changes (drop/rename column or table, type change, new NOT NULL on a populated table) use expand → backfill → contract across separate releases.
3. **Back up** the production database (or confirm point-in-time recovery) before deploying a migration.
4. **Deploy**: CI/CD runs `pnpm db:deploy` (`prisma migrate deploy`) as a release step **before** the new API version starts, using a database role with schema-change rights and a connection string from the platform's secret store. The runtime API should use a more restricted role where possible.
5. **Verify**: `pnpm db:status` reports "Database schema is up to date", then the API `/api/v1/health` reports `database: up`.
6. **Reference data**: run `pnpm db:seed:reference` after deploys that add roles/permissions. It is idempotent.
7. **Failure**: `prisma migrate resolve` marks a failed migration as rolled back/applied after the database is manually repaired; there are no automatic down migrations, so prefer forward-fix migrations and restore from backup for disasters.

## Authentication data

- **Hashes only.** `refresh_tokens.tokenHash`, `email_verification_tokens.tokenHash` and `password_reset_tokens.tokenHash` are SHA-256 of 256-bit random tokens (unique-indexed for lookup). The plain token exists only in the HTTP response / email. `users.passwordHash` is an Argon2id PHC string; it is nullable so seed users and future SSO accounts can exist without a password. It is never returned by the API.
- **Rotation** marks the consumed row `usedAt` and inserts the next row in the same `familyId`; presenting a used row revokes every row of the family (`revokedAt`, `revokedReason`: `logout` | `reuse_detected` | `password_reset` | `account_status`).
- **Housekeeping.** Expired rows are harmless (always checked by `expiresAt`) but accumulate. Add a scheduled cleanup (`DELETE … WHERE expiresAt < now() - interval '30 days'`) before launch; the `expiresAt` indexes exist for it.
- **Dev seed users have no password** and therefore cannot sign in. Create a real local account with `POST /auth/register` (use Mailpit to read the verification email), or `UPDATE users SET status='ACTIVE'` on a test account, then assign roles in the database (e.g. insert into `user_roles`).

## Migration history

- `20261111111224_init_core_identity_business` – enums, the 11 core tables, indexes, foreign keys and the CHECK constraints above.
- `20261111113337_auth_foundation` – renames `user_status` values in place (`PENDING`→`PENDING_VERIFICATION`, `DEACTIVATED`→`DISABLED`; existing rows preserved), adds `users.passwordHash`/`passwordChangedAt`, creates `refresh_tokens`, `email_verification_tokens`, `password_reset_tokens` with indexes and cascading foreign keys. Applied with `migrate deploy` (non-destructive); the enum change is hand-written because Prisma's generated drop/recreate would fail on existing data.
- `20261112101800_client_type` – adds the `client_type` enum (`MOBILE`, `WEB`, `ADMIN`) and `refresh_tokens.clientType` (existing sessions backfilled as `MOBILE`).
- `20261112110000_business_status_values` – renames `business_status.PENDING_VERIFICATION` to `PENDING_REVIEW` in place and adds `NOT_SUBMITTED` and `UNDER_REVIEW`. Separate from the next file because PostgreSQL cannot use a new enum value in the transaction that adds it.
- `20261112110100_business_management` – Phase 6: `business_type` and `membership_status` enums; `businesses.type` (backfilled from existing profiles), `submittedAt`, `rejectionReason`, `verifiedAt/ById` renamed to `reviewedAt/ById`; membership `status`/`joinedAt`/`invitedById` (existing members backfilled `joinedAt = createdAt`, status `ACTIVE`); profile columns described above (two column renames keep their data); `audit_logs.businessId`; indexes and CHECK constraints. Applied with `migrate deploy`; **no data was dropped or reset** (verified: `prisma migrate diff` reports no drift).
- `20261203171919_marketplace` – enums `product_category`, `incoterm`, `quotation_status`, `order_status`, `notification_kind`; tables `products`, `quotations`, `orders`, `conversations`, `messages`, `notifications`; CHECK constraints. Additive only.
