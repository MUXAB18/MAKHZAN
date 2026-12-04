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

  await seedMarketplace(prisma, supplierBusiness.id);
}

/** Fictional verified suppliers and their listings, so the apps have a catalogue to browse. */
async function seedMarketplace(prisma: PrismaClient, devSupplierBusinessId: string): Promise<void> {
  // The dev supplier account trades out of this business, so it must be verified.
  await prisma.business.update({
    where: { id: devSupplierBusinessId },
    data: { status: BusinessStatus.VERIFIED, tradeName: 'Punjab Agro Exports' },
  });

  const supplier = async (reg: string, tradeName: string, city: string) =>
    prisma.business.upsert({
      where: { country_registrationNumber: { country: 'PK', registrationNumber: reg } },
      update: { status: BusinessStatus.VERIFIED },
      create: {
        legalName: `${tradeName} (Pvt) Ltd`,
        tradeName,
        country: 'PK',
        city,
        registrationNumber: reg,
        type: BusinessType.SUPPLIER,
        status: BusinessStatus.VERIFIED,
      },
    });
  const sindh = await supplier('DEV-PK-0102', 'Sindh Fresh Co.', 'Mirpurkhas');
  const kunri = await supplier('DEV-PK-0103', 'Kunri Spice House', 'Kunri');
  const sargodha = await supplier('DEV-PK-0104', 'Sargodha Orchards', 'Sargodha');

  const listings = [
    {
      by: devSupplierBusinessId,
      name: '1121 Basmati Rice, extra long grain',
      category: 'RICE',
      origin: 'Punjab',
      packaging: '25 kg bags',
      priceFrom: '1150',
      priceTo: '1240',
      moq: '25',
      min: 14,
      max: 21,
    },
    {
      by: sindh.id,
      name: 'Sindhri Mangoes, grade A',
      category: 'FRUIT',
      origin: 'Sindh',
      packaging: '5 kg cartons',
      priceFrom: '940',
      priceTo: '1020',
      moq: '10',
      min: 7,
      max: 10,
    },
    {
      by: kunri.id,
      name: 'Red chilli, whole dried',
      category: 'SPICES',
      origin: 'Sindh',
      packaging: '20 kg sacks',
      priceFrom: '2100',
      priceTo: '2300',
      moq: '5',
      min: 10,
      max: 14,
    },
    {
      by: sargodha.id,
      name: 'Kinnow citrus, export grade',
      category: 'CITRUS',
      origin: 'Punjab',
      packaging: '10 kg cartons',
      priceFrom: '620',
      priceTo: '700',
      moq: '20',
      min: 7,
      max: 12,
    },
  ] as const;
  for (const l of listings) {
    const existing = await prisma.product.findFirst({
      where: { supplierBusinessId: l.by, name: l.name },
      select: { id: true },
    });
    if (existing) continue;
    await prisma.product.create({
      data: {
        supplierBusinessId: l.by,
        name: l.name,
        category: l.category,
        origin: l.origin,
        packaging: l.packaging,
        priceFrom: l.priceFrom,
        priceTo: l.priceTo,
        moq: l.moq,
        leadTimeMinDays: l.min,
        leadTimeMaxDays: l.max,
      },
    });
  }
}
