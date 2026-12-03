import { Injectable } from '@nestjs/common';
import type { Prisma } from '@makhzan/database';
import {
  BusinessStatus,
  DocumentStatus,
  UserStatus,
  offsetFor,
  type AdminAuditRow,
  type AdminBusinessRow,
  type AdminDocumentRow,
  type AdminOverview,
  type AdminUserRow,
  type BusinessKind,
  type StatusCounts,
} from '@makhzan/shared';
import type {
  AdminAuditQuery,
  AdminBusinessesQuery,
  AdminDocumentsQuery,
  AdminUsersQuery,
} from '@makhzan/validators';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';

const userSelect = {
  id: true,
  email: true,
  fullName: true,
  status: true,
  lastLoginAt: true,
  createdAt: true,
  roles: { select: { role: { select: { key: true } } } },
} satisfies Prisma.UserSelect;

const businessSelect = {
  id: true,
  legalName: true,
  tradeName: true,
  country: true,
  city: true,
  status: true,
  createdAt: true,
  buyerProfile: { select: { id: true } },
  supplierProfile: { select: { id: true } },
  _count: { select: { members: true } },
} satisfies Prisma.BusinessSelect;

const documentSelect = {
  id: true,
  businessId: true,
  type: true,
  status: true,
  fileName: true,
  expiresAt: true,
  createdAt: true,
  business: { select: { legalName: true } },
} satisfies Prisma.BusinessDocumentSelect;

type UserRecord = Prisma.UserGetPayload<{ select: typeof userSelect }>;
type BusinessRecord = Prisma.BusinessGetPayload<{ select: typeof businessSelect }>;
type DocumentRecord = Prisma.BusinessDocumentGetPayload<{ select: typeof documentSelect }>;

export const toAdminUserRow = (u: UserRecord): AdminUserRow => ({
  id: u.id,
  email: u.email,
  fullName: u.fullName,
  status: u.status,
  roles: u.roles.map((r) => r.role.key).sort(),
  lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  createdAt: u.createdAt.toISOString(),
});

export const toAdminBusinessRow = (b: BusinessRecord): AdminBusinessRow => {
  const kinds: BusinessKind[] = [];
  if (b.buyerProfile) kinds.push('BUYER');
  if (b.supplierProfile) kinds.push('SUPPLIER');
  return {
    id: b.id,
    legalName: b.legalName,
    tradeName: b.tradeName,
    country: b.country,
    city: b.city,
    status: b.status,
    kinds,
    memberCount: b._count.members,
    createdAt: b.createdAt.toISOString(),
  };
};

export const toAdminDocumentRow = (d: DocumentRecord): AdminDocumentRow => ({
  id: d.id,
  businessId: d.businessId,
  businessName: d.business.legalName,
  type: d.type,
  status: d.status,
  fileName: d.fileName,
  expiresAt: d.expiresAt?.toISOString() ?? null,
  createdAt: d.createdAt.toISOString(),
});

/** Builds `{ total, byStatus }` with every status present (zero when absent). */
export function toStatusCounts<S extends string>(
  statuses: readonly S[],
  groups: { status: S; count: number }[],
): StatusCounts<S> {
  const byStatus = Object.fromEntries(statuses.map((s) => [s, 0])) as Record<S, number>;
  let total = 0;
  for (const { status, count } of groups) {
    byStatus[status] = count;
    total += count;
  }
  return { total, byStatus };
}

const DAY_MS = 86_400_000;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(): Promise<AdminOverview> {
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setTime(since.getTime() - 6 * DAY_MS);

    const [users, businesses, documents, recentSignups, recentUsers, recentBusinesses, pending] =
      await Promise.all([
        this.prisma.user.groupBy({
          by: ['status'],
          where: { deletedAt: null },
          _count: { _all: true },
        }),
        this.prisma.business.groupBy({
          by: ['status'],
          where: { deletedAt: null },
          _count: { _all: true },
        }),
        this.prisma.businessDocument.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.user.findMany({
          where: { deletedAt: null, createdAt: { gte: since } },
          select: { createdAt: true },
        }),
        this.prisma.user.findMany({
          where: { deletedAt: null },
          select: userSelect,
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        this.prisma.business.findMany({
          where: { deletedAt: null },
          select: businessSelect,
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        this.prisma.businessDocument.findMany({
          where: { status: DocumentStatus.PENDING },
          select: documentSelect,
          orderBy: { createdAt: 'asc' },
          take: 5,
        }),
      ]);

    const perDay = new Map<string, number>();
    for (let i = 0; i < 7; i++) {
      perDay.set(new Date(since.getTime() + i * DAY_MS).toISOString().slice(0, 10), 0);
    }
    for (const { createdAt } of recentSignups) {
      const key = createdAt.toISOString().slice(0, 10);
      perDay.set(key, (perDay.get(key) ?? 0) + 1);
    }

    const counts = <S extends string>(
      statuses: Record<string, S>,
      rows: { status: S; _count: { _all: number } }[],
    ) =>
      toStatusCounts(
        Object.values(statuses),
        rows.map((r) => ({ status: r.status, count: r._count._all })),
      );

    return {
      users: counts(UserStatus, users),
      businesses: counts(BusinessStatus, businesses),
      documents: counts(DocumentStatus, documents),
      signups: [...perDay].map(([date, count]) => ({ date, count })),
      recentUsers: recentUsers.map(toAdminUserRow),
      recentBusinesses: recentBusinesses.map(toAdminBusinessRow),
      pendingDocuments: pending.map(toAdminDocumentRow),
    };
  }

  async users(q: AdminUsersQuery): Promise<Paginated<AdminUserRow>> {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(q.status && { status: q.status }),
      ...(q.search && {
        OR: [
          { email: { contains: q.search, mode: 'insensitive' } },
          { fullName: { contains: q.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: userSelect,
        orderBy: { [q.sortBy]: q.sortOrder },
        skip: offsetFor(q),
        take: q.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return Paginated.of(rows.map(toAdminUserRow), total, q);
  }

  async businesses(q: AdminBusinessesQuery): Promise<Paginated<AdminBusinessRow>> {
    const where: Prisma.BusinessWhereInput = {
      deletedAt: null,
      ...(q.status && { status: q.status }),
      ...(q.search && {
        OR: [
          { legalName: { contains: q.search, mode: 'insensitive' } },
          { tradeName: { contains: q.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.business.findMany({
        where,
        select: businessSelect,
        orderBy: { [q.sortBy]: q.sortOrder },
        skip: offsetFor(q),
        take: q.pageSize,
      }),
      this.prisma.business.count({ where }),
    ]);
    return Paginated.of(rows.map(toAdminBusinessRow), total, q);
  }

  async documents(q: AdminDocumentsQuery): Promise<Paginated<AdminDocumentRow>> {
    const where: Prisma.BusinessDocumentWhereInput = {
      ...(q.status && { status: q.status }),
      ...(q.search && {
        OR: [
          { fileName: { contains: q.search, mode: 'insensitive' } },
          { business: { legalName: { contains: q.search, mode: 'insensitive' } } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.businessDocument.findMany({
        where,
        select: documentSelect,
        orderBy: { [q.sortBy]: q.sortOrder },
        skip: offsetFor(q),
        take: q.pageSize,
      }),
      this.prisma.businessDocument.count({ where }),
    ]);
    return Paginated.of(rows.map(toAdminDocumentRow), total, q);
  }

  async auditLogs(q: AdminAuditQuery): Promise<Paginated<AdminAuditRow>> {
    const where: Prisma.AuditLogWhereInput = q.search
      ? {
          OR: [
            { action: { contains: q.search, mode: 'insensitive' } },
            { entityType: { contains: q.search, mode: 'insensitive' } },
            { actor: { email: { contains: q.search, mode: 'insensitive' } } },
          ],
        }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: { actor: { select: { email: true } } },
        orderBy: { createdAt: q.sortOrder },
        skip: offsetFor(q),
        take: q.pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return Paginated.of(
      rows.map((a) => ({
        id: a.id,
        actorEmail: a.actor?.email ?? null,
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId,
        createdAt: a.createdAt.toISOString(),
      })),
      total,
      q,
    );
  }
}
