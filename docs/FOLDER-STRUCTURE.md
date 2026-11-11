# Folder structure

```
makhzan/
├── apps/
│   ├── mobile/              Expo + Expo Router (buyers & suppliers)        @makhzan/mobile
│   ├── web/                 Next.js public web app (port 3000)             @makhzan/web
│   └── admin/               Next.js admin console (port 3001)              @makhzan/admin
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
├── turbo.json               task pipeline
├── pnpm-workspace.yaml      workspaces + allowed dependency build scripts
├── eslint.config.mjs        re-exports @makhzan/config/eslint
└── .env.example             all environment variables (copy to .env)
```

## Conventions

- Package names are `@makhzan/<folder>`.
- A feature in the API is `services/api/src/modules/<feature>/` containing `<feature>.module.ts`, `.controller.ts`, `.service.ts`, DTO/schema usage from `@makhzan/validators`, and tests beside the code (`*.test.ts`).
- Relative imports inside `services/api` **must include the `.js` extension** (ESM).
- Shared packages export everything through `src/index.ts`; consumers import only from the package root.
- tsconfig presets in `packages/config/tsconfig`: `base`, `library` (Node16 CJS output), `react-library`, `nestjs`, `nextjs`. Mobile extends `expo/tsconfig.base`.
- Generated or built output (`dist/`, `.next/`, `.expo/`, `src/generated/`) is never committed.
