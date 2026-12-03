import { Injectable } from '@nestjs/common';
import {
  DocumentStatus,
  type BusinessKind,
  type MyBusiness,
  type MyDashboard,
  type MyDocument,
} from '@makhzan/shared';
import { PrismaService } from '../../database/prisma.service.js';
import { toStatusCounts } from '../admin/admin.service.js';

/** Everything here is scoped to the caller's business memberships; nothing is read by client-supplied ids. */
@Injectable()
export class MeService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(userId: string): Promise<MyDashboard> {
    const memberships = await this.prisma.businessMember.findMany({
      where: { userId, status: 'ACTIVE', business: { deletedAt: null } },
      include: { business: { include: { buyerProfile: true, supplierProfile: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const businessIds = memberships.map((m) => m.businessId);

    const [grouped, recent] = await Promise.all([
      this.prisma.businessDocument.groupBy({
        by: ['status'],
        where: { businessId: { in: businessIds } },
        _count: { _all: true },
      }),
      this.prisma.businessDocument.findMany({
        where: { businessId: { in: businessIds } },
        include: { business: { select: { legalName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
    ]);

    const businesses: MyBusiness[] = memberships.map(({ business, role }) => {
      const kinds: BusinessKind[] = [];
      if (business.buyerProfile) kinds.push('BUYER');
      if (business.supplierProfile) kinds.push('SUPPLIER');
      return {
        id: business.id,
        legalName: business.legalName,
        country: business.country,
        status: business.status,
        kinds,
        memberRole: role,
      };
    });

    const recentDocuments: MyDocument[] = recent.map((d) => ({
      id: d.id,
      businessId: d.businessId,
      businessName: d.business.legalName,
      type: d.type,
      status: d.status,
      fileName: d.fileName,
      expiresAt: d.expiresAt?.toISOString() ?? null,
      rejectionReason: d.rejectionReason,
      createdAt: d.createdAt.toISOString(),
    }));

    return {
      businesses,
      documents: toStatusCounts(
        Object.values(DocumentStatus),
        grouped.map((g) => ({ status: g.status, count: g._count._all })),
      ),
      recentDocuments,
    };
  }
}
