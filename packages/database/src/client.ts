import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client';

export * from './generated/enums';
export { PrismaClient };

/** Creates a PrismaClient bound to PostgreSQL through the `pg` driver adapter. */
export function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: createPrismaAdapter(connectionString) });
}

/** Builds the driver adapter only; used by the NestJS PrismaService, which extends PrismaClient. */
export function createPrismaAdapter(connectionString: string): PrismaPg {
  return new PrismaPg({ connectionString });
}
