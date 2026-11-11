import { config } from 'dotenv';
import path from 'node:path';
import { defineConfig } from 'prisma/config';

// Prisma 7 no longer loads .env automatically. The single source of truth is the repo-root .env.
config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Not required for `prisma generate`; migrate/seed commands fail clearly if it is unset.
    url: process.env.DATABASE_URL ?? '',
  },
});
