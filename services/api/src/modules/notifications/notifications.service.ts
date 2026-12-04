import { Injectable, Logger } from '@nestjs/common';
import type { Notification, NotificationKind } from '@makhzan/database';
import { ApiErrorCode, type NotificationView, type UnreadCount } from '@makhzan/shared';
import type { ListNotificationsQuery } from '@makhzan/validators';
import { offsetFor } from '@makhzan/shared';
import { ApiException } from '../../common/errors/api-exception.js';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';

export interface NotificationInput {
  kind: NotificationKind;
  title: string;
  body: string;
  href?: string;
}

const toView = (n: Notification): NotificationView => ({
  id: n.id,
  kind: n.kind,
  title: n.title,
  body: n.body,
  href: n.href,
  read: n.readAt !== null,
  createdAt: n.createdAt.toISOString(),
});

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tells every active member of a business. Best effort: a notification failure must never fail
   * the business operation that caused it, so errors are logged and swallowed.
   */
  async notifyBusiness(businessId: string, input: NotificationInput): Promise<void> {
    try {
      const members = await this.prisma.businessMember.findMany({
        where: { businessId, status: 'ACTIVE', user: { status: 'ACTIVE', deletedAt: null } },
        select: { userId: true },
      });
      if (members.length === 0) return;
      await this.prisma.notification.createMany({
        data: members.map((m) => ({ userId: m.userId, ...input })),
      });
    } catch (error) {
      this.logger.error(
        `Failed to create notifications for business ${businessId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async list(
    user: AuthenticatedUser,
    query: ListNotificationsQuery,
  ): Promise<Paginated<NotificationView>> {
    const where = { userId: user.id, ...(query.unreadOnly && { readAt: null }) };
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return Paginated.of(rows.map(toView), total, query);
  }

  async unreadCount(user: AuthenticatedUser): Promise<UnreadCount> {
    return {
      count: await this.prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    };
  }

  async markRead(user: AuthenticatedUser, id: string): Promise<NotificationView> {
    // Scoped by userId in the WHERE clause: another user's id is indistinguishable from a missing one.
    const result = await this.prisma.notification.updateMany({
      where: { id, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    const row = await this.prisma.notification.findFirst({ where: { id, userId: user.id } });
    if (!row || (result.count === 0 && !row.readAt)) {
      throw new ApiException(404, ApiErrorCode.NOT_FOUND, 'Notification not found');
    }
    return toView(row);
  }

  async markAllRead(user: AuthenticatedUser): Promise<UnreadCount> {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { count: 0 };
  }
}
