import { createPrismaClient } from '../src/client';

/**
 * Seed entry point. Phase 1 has no reference data to seed (no business models exist yet);
 * this verifies the seed pipeline can reach the database. Reference-data seeding is added
 * together with the models that need it.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');

  const prisma = createPrismaClient(url);
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('Seed: database reachable. Nothing to seed in this phase.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
