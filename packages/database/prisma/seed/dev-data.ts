import {
  BusinessStatus,
  BusinessType,
  DocumentStatus,
  DocumentType,
  UserStatus,
} from '../../src/client';
import type { PrismaClient } from '../../src/client';

/**
 * Sample data for LOCAL DEVELOPMENT ONLY. Uses reserved `.test` addresses, fictional companies and
 * no credentials (authentication does not exist yet). Never run against production
 * (seed.ts enforces this). Idempotent.
 */
export async function seedDevData(prisma: PrismaClient): Promise<void> {
  const roles = await prisma.role.findMany({
    where: { key: { in: ['ADMIN', 'BUYER', 'SUPPLIER'] } },
  });
  const roleId = (key: string) => {
    const role = roles.find((r) => r.key === key);
    if (!role) throw new Error(`Role ${key} missing - reference data must be seeded first`);
    return role.id;
  };

  const user = (email: string, fullName: string, status = UserStatus.ACTIVE) =>
    prisma.user.upsert({
      where: { email },
      update: { fullName, status },
      create: { email, fullName, status, emailVerifiedAt: new Date() },
    });

  const [admin, buyerUser, supplierUser] = await Promise.all([
    user('admin.dev@example.test', 'Dev Administrator'),
    user('buyer.dev@example.test', 'Dev Buyer'),
    user('supplier.dev@example.test', 'Dev Supplier'),
  ]);

  const grant = (userId: string, key: string) =>
    prisma.userRole.upsert({
      where: { userId_roleId: { userId, roleId: roleId(key) } },
      update: {},
      create: { userId, roleId: roleId(key), assignedById: admin.id },
    });
  await Promise.all([
    grant(admin.id, 'ADMIN'),
    grant(buyerUser.id, 'BUYER'),
    grant(supplierUser.id, 'SUPPLIER'),
  ]);

  const buyerBusiness = await prisma.business.upsert({
    where: { country_registrationNumber: { country: 'AE', registrationNumber: 'DEV-AE-0001' } },
    update: {},
    create: {
      legalName: 'Dev Gulf Trading LLC',
      country: 'AE',
      city: 'Dubai',
      registrationNumber: 'DEV-AE-0001',
      type: BusinessType.BUYER,
      status: BusinessStatus.VERIFIED,
      submittedAt: new Date(),
      reviewedAt: new Date(),
      reviewedById: admin.id,
      buyerProfile: {
        create: {
          destinationCountries: ['AE', 'SA'],
          preferredCommodities: ['Basmati rice', 'Citrus'],
          monthlyPurchaseVolume: '120.00',
          purchaseRequirements: 'Container loads, SGS inspection before shipping.',
          preferredCurrency: 'USD',
          annualPurchaseVolume: '2500000.00',
        },
      },
    },
  });

  const supplierBusiness = await prisma.business.upsert({
    where: { country_registrationNumber: { country: 'PK', registrationNumber: 'DEV-PK-0001' } },
    update: {},
    create: {
      legalName: 'Dev Punjab Agro Exports (Pvt) Ltd',
      country: 'PK',
      city: 'Lahore',
      registrationNumber: 'DEV-PK-0001',
      type: BusinessType.SUPPLIER,
      status: BusinessStatus.PENDING_REVIEW,
      submittedAt: new Date(),
      supplierProfile: {
        create: {
          yearEstablished: 2012,
          annualCapacityTonnes: '12000.00',
          operatingMarkets: ['AE'],
          exportExperienceYears: 12,
          availableCommodities: ['Basmati rice', 'Mango'],
          monthlySupplyCapacity: '1000.00',
          certifications: ['GlobalG.A.P.'],
          minimumOrderValue: '5000.00',
          currency: 'USD',
        },
      },
    },
  });

  const member = (businessId: string, userId: string) =>
    prisma.businessMember.upsert({
      where: { businessId_userId: { businessId, userId } },
      update: {},
      create: { businessId, userId, role: 'OWNER' },
    });
  await Promise.all([
    member(buyerBusiness.id, buyerUser.id),
    member(supplierBusiness.id, supplierUser.id),
  ]);

  // Metadata only: no real file exists behind this key.
  await prisma.businessDocument.upsert({
    where: { storageKey: 'dev/seed/pk-business-registration.pdf' },
    update: {},
    create: {
      businessId: supplierBusiness.id,
      type: DocumentType.BUSINESS_REGISTRATION,
      status: DocumentStatus.PENDING,
      storageKey: 'dev/seed/pk-business-registration.pdf',
      fileName: 'business-registration.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 123_456,
      uploadedById: supplierUser.id,
    },
  });
}
