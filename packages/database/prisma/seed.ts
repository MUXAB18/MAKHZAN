import { config } from 'dotenv';
import path from 'node:path';
import { createPrismaClient } from '../src/client';
import { seedDevData } from './seed/dev-data';
import { seedReferenceData } from './seed/reference-data';

// Repo-root .env (absent in CI/production, where variables come from the platform).
config({ path: path.resolve(__dirname, '../../../.env'), quiet: true });

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Usage:
 *   pnpm db:seed             reference data + sample development data (local DB only)
 *   pnpm db:seed:reference   reference data only (the only mode permitted outside local dev)
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');

  const referenceOnly = process.argv.includes('--reference-only');

  if (!referenceOnly) {
    const host = new URL(url).hostname;
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Refusing to seed development data: NODE_ENV=production. Use db:seed:reference.',
      );
    }
    if (!LOCAL_HOSTS.has(host)) {
      throw new Error(
        `Refusing to seed development data into non-local database host "${host}". Use db:seed:reference.`,
      );
    }
  }

  const prisma = createPrismaClient(url);
  try {
    await seedReferenceData(prisma);
    console.log('Seeded reference data (roles, permissions).');
    if (!referenceOnly) {
      await seedDevData(prisma);
      console.log('Seeded development sample data.');
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
