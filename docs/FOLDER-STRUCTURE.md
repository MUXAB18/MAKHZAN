# Folder structure

```
makhzan/
├── apps/
│   ├── buyer/               Expo app for buyers (port 8081)                @makhzan/buyer
│   ├── supplier/            Expo app for suppliers (port 8082)             @makhzan/supplier
│   ├── web/                 Next.js marketing site (port 3000)            @makhzan/web
│   └── admin/               Next.js admin console, served at /admin (3001) @makhzan/admin
├── services/
│   └── api/                 NestJS REST API (port 4000)                    @makhzan/api
│       └── src/
│           ├── main.ts              bootstrap: prefix, CORS, Swagger, shutdown hooks
│           ├── app.module.ts        root module + global filter/interceptor
│           ├── config/              env schema (Zod), typed AppConfigService
│           ├── database/            PrismaService / PrismaModule
│           ├── common/              filters, interceptors, pipes (cross-cutting only)
│           └── modules/             one folder per feature (health today)
├── packages/
│   ├── database/            Prisma schema, migrations, seed, client export @makhzan/database
│   │   ├── prisma/          schema.prisma, migrations/, seed.ts
│   │   ├── prisma.config.ts datasource URL, migrations path, seed command
│   │   └── src/             client factory + re-exports (src/generated is git-ignored)
│   ├── shared/              response/pagination types, constants           @makhzan/shared
│   ├── validators/          Zod schemas (+ tests)                          @makhzan/validators
│   ├── api-client/          typed fetch client for the REST API            @makhzan/api-client
│   ├── ui/                  shared React components (web + admin only)     @makhzan/ui
│   └── config/              tsconfig presets + ESLint flat config          @makhzan/config
├── docs/                    this documentation
├── README.md                project overview
├── tsconfig.json            root config (editor tooling; extends packages/config base)
├── turbo.json               task pipeline
├── pnpm-workspace.yaml      workspaces + allowed dependency build scripts
├── eslint.config.mjs        re-exports @makhzan/config/eslint
└── .env.example             all environment variables (copy to .env)
```

## Shared package internals

```
packages/shared/src/        api.ts (envelope, pagination meta) · pagination.ts · enums.ts · errors.ts
                            common.ts · constants.ts · design-tokens.ts
packages/validators/src/    common.ts · form.ts · pagination.ts (list queries) · env.ts
packages/api-client/src/    client.ts (ApiClient) · errors.ts · types.ts (TokenProvider, options)
packages/ui/                src/components/*.tsx · src/lib/cn.ts · scripts/build-theme.mjs -> dist/theme.css
packages/config/            tsconfig/ · eslint/{base,boundaries}.mjs · prettier/index.mjs
scripts/                    check-workspace.mjs (dependency graph + exports verification)
```

## Application internals

```
apps/buyer/, apps/supplier/   thin Expo shells: app.json, app/ routes that re-export mobile-core screens,
                             and a root _layout that calls setAppConfig({ role, appName })

packages/mobile-core/
├── assets/                  logo
└── src/
    ├── screens/             auth/, app/, entry, root-layout (all screens)
    ├── config/env.ts        EXPO_PUBLIC_* configuration
    ├── theme/               design tokens (colors, spacing, typography)
    ├── components/ui/       reusable presentational components
    ├── features/<feature>/  screens, hooks, components for one feature (health today)
    ├── lib/                 api client, query client
    ├── providers/           AppProviders (TanStack Query)
    └── stores/              Zustand stores (client-only state)

apps/web/src/
├── app/(site)/              /, /for-buyers, /for-suppliers, /contact, and the /verify-email and
│                            /reset-password hand-off pages (show the emailed code, point to the apps)
├── app/                     root layout (SEO metadata), robots.ts, sitemap.ts
├── components/layout/       Header, Footer
├── components/marketing/    Section, FeatureGrid, AppButton (store link or "Coming soon")
└── config/                  env.ts (site URL, app links, contact email), site.ts (name, routes, nav)

apps/admin/src/
├── app/(dashboard)/         dashboard route group wrapped by DashboardShell; robots.ts disallows all
├── components/layout/       DashboardShell, Sidebar, Topbar
├── components/dashboard/    admin page building blocks (PageHeader)
└── config/                  env.ts, site.ts, navigation.ts
```

## Conventions

- Package names are `@makhzan/<folder>`.
- A feature in the API is `services/api/src/modules/<feature>/` containing `<feature>.module.ts`, `.controller.ts`, `.service.ts`, DTO/schema usage from `@makhzan/validators`, and tests beside the code (`*.test.ts`).
- Relative imports inside `services/api` **must include the `.js` extension** (ESM).
- Shared packages export everything through `src/index.ts`; consumers import only from the package root.
- tsconfig presets in `packages/config/tsconfig`: `base`, `library` (Node16 CJS output), `react-library`, `nestjs`, `nextjs`. Mobile extends `expo/tsconfig.base`.
- Generated or built output (`dist/`, `.next/`, `.expo/`, `src/generated/`) is never committed.

## Package boundaries

| Package               | May depend on                                          | Must never depend on               |
| --------------------- | ------------------------------------------------------ | ---------------------------------- |
| `apps/*`              | `api-client`, `ui` (web/admin), `shared`, `validators` | `database`, Prisma, `@makhzan/api` |
| `services/api`        | `database`, `shared`, `validators`                     | any `apps/*`                       |
| `packages/database`   | (Prisma only)                                          | everything else                    |
| `packages/validators` | `shared`                                               | `database`, `api`                  |
| `packages/api-client` | `shared`                                               | `database`, `api`                  |
| `packages/ui`         | React                                                  | `database`, `api`                  |
| `packages/shared`     | nothing                                                | everything else                    |

Enforced by ESLint (`no-restricted-imports`); see DECISIONS D14.
