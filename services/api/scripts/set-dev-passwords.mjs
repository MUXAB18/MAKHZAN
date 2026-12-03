// LOCAL DEVELOPMENT ONLY: gives the seeded sample accounts (admin/buyer/supplier .dev@example.test)
// a password so the web apps can be signed into. Refuses production and non-local databases.
//   pnpm --filter @makhzan/api dev:passwords
import { hash } from '@node-rs/argon2';
import { createPrismaClient } from '@makhzan/database';
import { config } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(here, '../../../.env'), quiet: true });

const DEV_PASSWORD = 'Makhzan-dev-2026';
const EMAILS = ['admin.dev@example.test', 'buyer.dev@example.test', 'supplier.dev@example.test'];

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
if (process.env.NODE_ENV === 'production')
  throw new Error('Refusing to run with NODE_ENV=production');
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(new URL(url).hostname)) {
  throw new Error('Refusing to set dev passwords on a non-local database');
}

const prisma = createPrismaClient(url);
try {
  const passwordHash = await hash(DEV_PASSWORD, {
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
  const { count } = await prisma.user.updateMany({
    where: { email: { in: EMAILS } },
    data: { passwordHash, passwordChangedAt: new Date() },
  });
  console.log(`Set the development password on ${count} sample account(s): ${EMAILS.join(', ')}`);
  if (count === 0) console.log('None found - run `pnpm --filter @makhzan/database seed` first.');
} finally {
  await prisma.$disconnect();
}
