import * as prisma from '@makhzan/database';
import { sharedEnums } from '@makhzan/shared';
import { describe, expect, it } from 'vitest';

/**
 * @makhzan/shared mirrors Prisma enums for clients (which may not import the database package).
 * This test is the guard against the two definitions drifting apart.
 */
describe('shared enums match Prisma enums', () => {
  for (const [name, shared] of Object.entries(sharedEnums)) {
    it(name, () => {
      const fromPrisma = (prisma as unknown as Record<string, Record<string, string>>)[name];
      expect(fromPrisma, `${name} missing from @makhzan/database`).toBeDefined();
      expect(Object.values(shared).sort()).toEqual(Object.values(fromPrisma ?? {}).sort());
    });
  }
});
