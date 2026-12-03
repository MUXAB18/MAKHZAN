import { config } from 'dotenv';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BusinessStatus, Prisma, createPrismaClient, type PrismaClient } from './index';

// Runs from packages/database. Skipped when no database is configured (e.g. a bare checkout).
config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });
const url = process.env.DATABASE_URL;

describe.skipIf(!url)('database integration (real PostgreSQL)', () => {
  let prisma: PrismaClient;
  const tag = `it-${Date.now()}`;
  const emails: string[] = [];
  const businessIds: string[] = [];

  const makeUser = (suffix: string) => {
    const email = `${tag}-${suffix}@example.test`;
    emails.push(email);
    return prisma.user.create({ data: { email, fullName: `Integration ${suffix}` } });
  };

  beforeAll(() => {
    prisma = createPrismaClient(url as string);
  });

  afterAll(async () => {
    await prisma.businessMember.deleteMany({
      where: { business: { legalName: { startsWith: tag } } },
    });
    await prisma.business.deleteMany({ where: { id: { in: businessIds } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.$disconnect();
  });

  it('connects and runs a query', async () => {
    const rows = await prisma.$queryRaw<{ ok: number }[]>`SELECT 1 AS ok`;
    expect(rows[0]?.ok).toBe(1);
  });

  it('writes and reads related records, preserving Decimal precision', async () => {
    const user = await makeUser('rw');
    const business = await prisma.business.create({
      data: {
        legalName: `${tag} Trading`,
        type: 'BUYER',
        country: 'AE',
        members: { create: { userId: user.id, role: 'OWNER' } },
        buyerProfile: {
          create: { annualPurchaseVolume: '1234567.89', destinationCountries: ['AE'] },
        },
      },
      include: { buyerProfile: true, members: true },
    });
    businessIds.push(business.id);

    const read = await prisma.business.findUniqueOrThrow({
      where: { id: business.id },
      include: { buyerProfile: true },
    });
    expect(read.status).toBe(BusinessStatus.NOT_SUBMITTED);
    expect(read.buyerProfile?.annualPurchaseVolume?.toString()).toBe('1234567.89');
    expect(read.createdAt).toBeInstanceOf(Date);
    expect(business.members).toHaveLength(1);
  });

  it('enforces unique email', async () => {
    const user = await makeUser('dup');
    await expect(
      prisma.user.create({ data: { email: user.email, fullName: 'Duplicate' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('enforces the lower-case email CHECK constraint', async () => {
    const email = `${tag}-UPPER@example.test`;
    await expect(prisma.user.create({ data: { email, fullName: 'Upper' } })).rejects.toThrow();
  });

  it('rejects negative money via CHECK constraint', async () => {
    const business = await prisma.business.create({
      data: { legalName: `${tag} Neg`, type: 'BUYER', country: 'PK' },
    });
    businessIds.push(business.id);
    await expect(
      prisma.supplierProfile.create({
        data: { businessId: business.id, minimumOrderValue: '-1.00' },
      }),
    ).rejects.toThrow();
  });

  it('applies deletion policies: restrict for users in a business, cascade for profiles', async () => {
    const user = await makeUser('del');
    const business = await prisma.business.create({
      data: {
        legalName: `${tag} Del`,
        type: 'BUYER',
        country: 'PK',
        members: { create: { userId: user.id } },
        supplierProfile: { create: { currency: 'USD' } },
      },
    });
    businessIds.push(business.id);

    // A user who is a business member cannot be hard-deleted.
    await expect(prisma.user.delete({ where: { id: user.id } })).rejects.toMatchObject({
      code: 'P2003',
    });

    // Deleting the business cascades to its members and profile.
    await prisma.business.delete({ where: { id: business.id } });
    expect(await prisma.businessMember.count({ where: { businessId: business.id } })).toBe(0);
    expect(await prisma.supplierProfile.count({ where: { businessId: business.id } })).toBe(0);
  });

  it('enforces business integrity: unique live name per country, rejection reason, one member per user', async () => {
    const user = await makeUser('biz');
    const name = `${tag} Unique Co`;
    const first = await prisma.business.create({
      data: { legalName: name, type: 'SUPPLIER', country: 'PK' },
    });
    businessIds.push(first.id);

    // Case-insensitive duplicate in the same country is rejected; another country is fine.
    await expect(
      prisma.business.create({
        data: { legalName: name.toUpperCase(), type: 'SUPPLIER', country: 'PK' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
    const other = await prisma.business.create({
      data: { legalName: name, type: 'SUPPLIER', country: 'AE' },
    });
    businessIds.push(other.id);

    // REJECTED / SUSPENDED need a reason.
    await expect(
      prisma.business.update({ where: { id: first.id }, data: { status: 'REJECTED' } }),
    ).rejects.toThrow();
    await prisma.business.update({
      where: { id: first.id },
      data: { status: 'REJECTED', rejectionReason: 'Documents unreadable' },
    });

    await prisma.businessMember.create({
      data: { businessId: first.id, userId: user.id, role: 'OWNER' },
    });
    await expect(
      prisma.businessMember.create({ data: { businessId: first.id, userId: user.id } }),
    ).rejects.toMatchObject({ code: 'P2002' });

    // Soft-deleting frees the name.
    await prisma.business.update({ where: { id: first.id }, data: { deletedAt: new Date() } });
    const reuse = await prisma.business.create({
      data: { legalName: name, type: 'BUYER', country: 'PK' },
    });
    businessIds.push(reuse.id);
  });

  it('rolls back a failed transaction', async () => {
    const email = `${tag}-tx@example.test`;
    emails.push(email);
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.user.create({ data: { email, fullName: 'Tx' } });
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');
    expect(await prisma.user.count({ where: { email } })).toBe(0);
  });

  it('keeps Prisma error codes reachable through the exported namespace', () => {
    expect(Prisma.PrismaClientKnownRequestError).toBeTypeOf('function');
  });
});
