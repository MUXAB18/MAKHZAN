import { Injectable } from '@nestjs/common';
import type { Prisma } from '@makhzan/database';
import {
  ApiErrorCode,
  offsetFor,
  type AdminMarketplaceOverview,
  type AdminUserDetail,
  type AnnouncementResult,
  type OrderView,
  type ProductView,
  type QuotationView,
  type StatusCounts,
} from '@makhzan/shared';
import type {
  AdminCancelOrderInput,
  AdminOrdersQuery,
  AdminProductStatusInput,
  AdminProductsQuery,
  AdminQuotationsQuery,
  AnnouncementInput,
  SetUserRoleInput,
  SetUserStatusInput,
} from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { toOrderView } from '../orders/orders.service.js';
import { toProductView } from '../products/products.service.js';
import { effectiveStatus, toQuotationView } from '../quotations/quotations.service.js';

const DAY_MS = 86_400_000;
const notFound = (what: string) => new ApiException(404, ApiErrorCode.NOT_FOUND, `${what} not found`);
const conflict = (message: string) => new ApiException(409, ApiErrorCode.CONFLICT, message);

const orderInclude = { product: true, buyer: true, supplier: true } satisfies Prisma.OrderInclude;
const quoteInclude = {
  product: true,
  buyer: true,
  supplier: true,
  order: { select: { id: true } },
} satisfies Prisma.QuotationInclude;

const counts = <S extends string>(statuses: readonly S[], rows: { status: S; n: number }[]) => {
  const byStatus = Object.fromEntries(statuses.map((s) => [s, 0])) as Record<S, number>;
  let total = 0;
  for (const r of rows) {
    byStatus[r.status] = r.n;
    total += r.n;
  }
  return { total, byStatus } as StatusCounts<S>;
};

const QUOTATION_STATUSES = ['REQUESTED', 'QUOTED', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED'] as const;
const ORDER_STATUSES = ['PREPARING', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'] as const;
const STAFF_ROLES = ['ADMIN', 'SUPPORT', 'QUALITY_INSPECTOR', 'WAREHOUSE_MANAGER'];

/** Platform-wide operations for staff: user control, marketplace moderation, announcements. */
@Injectable()
export class AdminOpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // ───────────── Users ─────────────

  async userDetail(id: string): Promise<AdminUserDetail> {
    const u = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: {
        roles: { select: { role: { select: { key: true } } } },
        memberships: { include: { business: true } },
      },
    });
    if (!u) throw notFound('User');
    const activeSessions = await this.prisma.refreshToken.count({
      where: { userId: id, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    return {
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      status: u.status,
      roles: u.roles.map((r) => r.role.key).sort(),
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      createdAt: u.createdAt.toISOString(),
      phone: u.phone,
      emailVerifiedAt: u.emailVerifiedAt?.toISOString() ?? null,
      activeSessions,
      businesses: u.memberships.map((m) => ({
        id: m.businessId,
        name: m.business.legalName,
        role: m.role,
        status: m.business.status,
      })),
    };
  }

  /** The platform must always keep at least one active administrator. */
  private async assertNotLastAdmin(userId: string) {
    const others = await this.prisma.user.count({
      where: {
        id: { not: userId },
        status: 'ACTIVE',
        deletedAt: null,
        roles: { some: { role: { key: 'ADMIN' } } },
      },
    });
    if (others === 0) throw conflict('This is the last active administrator.');
  }

  async setUserStatus(
    admin: AuthenticatedUser,
    id: string,
    input: SetUserStatusInput,
    meta: RequestMeta,
  ) {
    if (id === admin.id) throw conflict('You cannot change your own account status.');
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: { roles: { select: { role: { select: { key: true } } } } },
    });
    if (!user) throw notFound('User');
    if (input.status !== 'ACTIVE' && user.roles.some((r) => r.role.key === 'ADMIN')) {
      await this.assertNotLastAdmin(id);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { status: input.status } });
      if (input.status !== 'ACTIVE') {
        // Ends every session so the account is locked out as soon as access tokens lapse.
        await tx.refreshToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date(), revokedReason: 'account_status' },
        });
      }
      await this.audit.record(
        {
          actorId: admin.id,
          action: `admin.user.${input.status.toLowerCase()}`,
          entityType: 'User',
          entityId: id,
          metadata: { reason: input.reason ?? null },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
    });
    return this.userDetail(id);
  }

  async setUserRole(admin: AuthenticatedUser, id: string, input: SetUserRoleInput, meta: RequestMeta) {
    const [user, role] = await Promise.all([
      this.prisma.user.findFirst({ where: { id, deletedAt: null } }),
      this.prisma.role.findUnique({ where: { key: input.role } }),
    ]);
    if (!user) throw notFound('User');
    if (!role) throw notFound('Role');
    if (input.action === 'revoke') {
      if (id === admin.id && input.role === 'ADMIN') {
        throw conflict('You cannot remove your own administrator role.');
      }
      if (input.role === 'ADMIN') await this.assertNotLastAdmin(id);
      await this.prisma.userRole.deleteMany({ where: { userId: id, roleId: role.id } });
    } else {
      await this.prisma.userRole.upsert({
        where: { userId_roleId: { userId: id, roleId: role.id } },
        update: {},
        create: { userId: id, roleId: role.id, assignedById: admin.id },
      });
    }
    await this.audit.recordSafe({
      actorId: admin.id,
      action: `admin.user.role_${input.action}`,
      entityType: 'User',
      entityId: id,
      metadata: { role: input.role, staff: STAFF_ROLES.includes(input.role) },
      ipAddress: meta.ipAddress,
    });
    return this.userDetail(id);
  }

  // ───────────── Marketplace ─────────────

  async products(q: AdminProductsQuery): Promise<Paginated<ProductView>> {
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(q.category && { category: q.category }),
      ...(q.isActive !== undefined && { isActive: q.isActive }),
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { supplier: { legalName: { contains: q.search, mode: 'insensitive' } } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: { supplier: true },
        orderBy: { [q.sortBy]: q.sortOrder },
        skip: offsetFor(q),
        take: q.pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return Paginated.of(rows.map(toProductView), total, q);
  }

  async setProductStatus(
    admin: AuthenticatedUser,
    id: string,
    input: AdminProductStatusInput,
    meta: RequestMeta,
  ): Promise<ProductView> {
    const existing = await this.prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw notFound('Product');
    const row = await this.prisma.product.update({
      where: { id },
      data: { isActive: input.isActive },
      include: { supplier: true },
    });
    await this.audit.recordSafe({
      actorId: admin.id,
      businessId: row.supplierBusinessId,
      action: input.isActive ? 'admin.product.activate' : 'admin.product.deactivate',
      entityType: 'Product',
      entityId: id,
      metadata: { reason: input.reason ?? null },
      ipAddress: meta.ipAddress,
    });
    if (!input.isActive) {
      await this.notifications.notifyBusiness(row.supplierBusinessId, {
        kind: 'SYSTEM',
        title: 'Product hidden by Makhzan',
        body: `"${row.name}" was hidden from buyers${input.reason ? `: ${input.reason}` : '.'}`,
        href: '/products',
      });
    }
    return toProductView(row);
  }

  async quotations(q: AdminQuotationsQuery): Promise<Paginated<QuotationView>> {
    const where: Prisma.QuotationWhereInput = {
      ...(q.status && { status: q.status }),
      ...(q.search && {
        OR: [
          { product: { name: { contains: q.search, mode: 'insensitive' } } },
          { buyer: { legalName: { contains: q.search, mode: 'insensitive' } } },
          { supplier: { legalName: { contains: q.search, mode: 'insensitive' } } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.quotation.findMany({
        where,
        include: quoteInclude,
        orderBy: { createdAt: q.sortOrder },
        skip: offsetFor(q),
        take: q.pageSize,
      }),
      this.prisma.quotation.count({ where }),
    ]);
    return Paginated.of(
      rows.map((r) => toQuotationView({ ...r, status: effectiveStatus(r) })),
      total,
      q,
    );
  }

  async orders(q: AdminOrdersQuery): Promise<Paginated<OrderView>> {
    const where: Prisma.OrderWhereInput = {
      ...(q.status && { status: q.status }),
      ...(q.search && {
        OR: [
          { product: { name: { contains: q.search, mode: 'insensitive' } } },
          { buyer: { legalName: { contains: q.search, mode: 'insensitive' } } },
          { supplier: { legalName: { contains: q.search, mode: 'insensitive' } } },
          ...(/^\d+$/.test(q.search) ? [{ orderNumber: Number(q.search) }] : []),
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: { [q.sortBy]: q.sortOrder },
        skip: offsetFor(q),
        take: q.pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);
    return Paginated.of(rows.map(toOrderView), total, q);
  }

  async order(id: string): Promise<OrderView> {
    const row = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!row) throw notFound('Order');
    return toOrderView(row);
  }

  async cancelOrder(
    admin: AuthenticatedUser,
    id: string,
    input: AdminCancelOrderInput,
    meta: RequestMeta,
  ): Promise<OrderView> {
    const existing = await this.prisma.order.findUnique({ where: { id } });
    if (!existing) throw notFound('Order');
    if (existing.status === 'DELIVERED' || existing.status === 'CANCELLED') {
      throw conflict(`A ${existing.status.toLowerCase()} order cannot be cancelled.`);
    }
    const row = await this.prisma.order.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: orderInclude,
    });
    await this.audit.recordSafe({
      actorId: admin.id,
      action: 'admin.order.cancel',
      entityType: 'Order',
      entityId: id,
      metadata: { reason: input.reason },
      ipAddress: meta.ipAddress,
    });
    const message = {
      kind: 'ORDER' as const,
      title: 'Order cancelled by Makhzan',
      body: `Order MK-${row.orderNumber} was cancelled: ${input.reason}`,
    };
    await Promise.all([
      this.notifications.notifyBusiness(row.buyerBusinessId, { ...message, href: `/order/${id}` }),
      this.notifications.notifyBusiness(row.supplierBusinessId, { ...message, href: `/order/${id}` }),
    ]);
    return toOrderView(row);
  }

  async marketplaceOverview(): Promise<AdminMarketplaceOverview> {
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setTime(since.getTime() - 6 * DAY_MS);

    const [products, activeProducts, quotes, orders, value, delivered, recent, perDay, byBusiness] =
      await Promise.all([
        this.prisma.product.count({ where: { deletedAt: null } }),
        this.prisma.product.count({ where: { deletedAt: null, isActive: true } }),
        this.prisma.quotation.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.order.aggregate({
          where: { status: { not: 'CANCELLED' } },
          _sum: { totalPrice: true },
        }),
        this.prisma.order.aggregate({
          where: { status: 'DELIVERED' },
          _sum: { totalPrice: true },
        }),
        this.prisma.order.findMany({ include: orderInclude, orderBy: { createdAt: 'desc' }, take: 5 }),
        this.prisma.order.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
        this.prisma.order.groupBy({
          by: ['supplierBusinessId'],
          where: { status: { not: 'CANCELLED' } },
          _count: { _all: true },
          _sum: { totalPrice: true },
          orderBy: { _sum: { totalPrice: 'desc' } },
          take: 5,
        }),
      ]);

    const days = new Map<string, number>();
    for (let i = 0; i < 7; i++) {
      days.set(new Date(since.getTime() + i * DAY_MS).toISOString().slice(0, 10), 0);
    }
    for (const { createdAt } of perDay) {
      const k = createdAt.toISOString().slice(0, 10);
      days.set(k, (days.get(k) ?? 0) + 1);
    }
    const names = await this.prisma.business.findMany({
      where: { id: { in: byBusiness.map((b) => b.supplierBusinessId) } },
      select: { id: true, legalName: true },
    });
    const nameOf = new Map(names.map((n) => [n.id, n.legalName]));

    return {
      products: { total: products, active: activeProducts },
      quotations: counts(
        QUOTATION_STATUSES,
        quotes.map((r) => ({ status: r.status, n: r._count._all })),
      ),
      orders: counts(
        ORDER_STATUSES,
        orders.map((r) => ({ status: r.status, n: r._count._all })),
      ),
      orderValue: (value._sum.totalPrice ?? 0).toString(),
      deliveredValue: (delivered._sum.totalPrice ?? 0).toString(),
      ordersPerDay: [...days].map(([date, count]) => ({ date, count })),
      topSuppliers: byBusiness.map((b) => ({
        id: b.supplierBusinessId,
        name: nameOf.get(b.supplierBusinessId) ?? 'Unknown',
        orders: b._count._all,
        value: (b._sum.totalPrice ?? 0).toString(),
      })),
      recentOrders: recent.map(toOrderView),
    };
  }

  // ───────────── Announcements ─────────────

  async announce(
    admin: AuthenticatedUser,
    input: AnnouncementInput,
    meta: RequestMeta,
  ): Promise<AnnouncementResult> {
    const role = { BUYERS: 'BUYER', SUPPLIERS: 'SUPPLIER' }[input.audience as 'BUYERS' | 'SUPPLIERS'];
    const where: Prisma.UserWhereInput = {
      status: 'ACTIVE',
      deletedAt: null,
      ...(role && { roles: { some: { role: { key: role } } } }),
      ...(input.audience === 'STAFF' && {
        roles: { some: { role: { key: { in: STAFF_ROLES } } } },
      }),
    };
    const users = await this.prisma.user.findMany({ where, select: { id: true } });
    if (users.length > 0) {
      await this.prisma.notification.createMany({
        data: users.map((u) => ({
          userId: u.id,
          kind: 'SYSTEM' as const,
          title: input.title,
          body: input.body,
          href: input.href ?? null,
        })),
      });
    }
    await this.audit.recordSafe({
      actorId: admin.id,
      action: 'admin.announcement.send',
      entityType: 'Announcement',
      entityId: admin.id,
      metadata: { audience: input.audience, title: input.title, recipients: users.length },
      ipAddress: meta.ipAddress,
    });
    return { recipients: users.length };
  }
}
