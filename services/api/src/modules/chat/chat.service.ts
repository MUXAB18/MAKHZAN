import { Injectable } from '@nestjs/common';
import type { Business, Message, Prisma, Conversation } from '@makhzan/database';
import {
  ApiErrorCode,
  offsetFor,
  type ConversationView,
  type MessageView,
  type TradeSide,
} from '@makhzan/shared';
import type {
  ListConversationsQuery,
  ListMessagesQuery,
  SendMessageInput,
  StartConversationInput,
  TradeQuery,
} from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { businessName, toPartyRef } from '../trade/trade.mapper.js';
import { TradeAccessService } from '../trade/trade-access.service.js';

type ConversationRow = Conversation & { buyer: Business; supplier: Business };

const notFound = () => new ApiException(404, ApiErrorCode.NOT_FOUND, 'Conversation not found');

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trade: TradeAccessService,
    private readonly notifications: NotificationsService,
  ) {}

  private sideOf(conversation: Conversation, businessId: string): TradeSide | null {
    if (conversation.buyerBusinessId === businessId) return 'BUYER';
    if (conversation.supplierBusinessId === businessId) return 'SUPPLIER';
    return null;
  }

  private async view(row: ConversationRow, businessId: string): Promise<ConversationView> {
    const [last, unreadCount] = await Promise.all([
      this.prisma.message.findFirst({
        where: { conversationId: row.id },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.message.count({
        where: { conversationId: row.id, senderBusinessId: { not: businessId }, readAt: null },
      }),
    ]);
    const counterpart = row.buyerBusinessId === businessId ? row.supplier : row.buyer;
    return {
      id: row.id,
      counterpart: toPartyRef(counterpart),
      lastMessage: last
        ? {
            body: last.body,
            mine: last.senderBusinessId === businessId,
            createdAt: last.createdAt.toISOString(),
          }
        : null,
      unreadCount,
      lastMessageAt: row.lastMessageAt.toISOString(),
    };
  }

  async list(
    user: AuthenticatedUser,
    query: ListConversationsQuery,
  ): Promise<Paginated<ConversationView>> {
    const context = await this.trade.forAny(user, query.businessId, false);
    const id = context.business.id;
    const where: Prisma.ConversationWhereInput = {
      OR: [{ buyerBusinessId: id }, { supplierBusinessId: id }],
    };
    const [rows, total] = await Promise.all([
      this.prisma.conversation.findMany({
        where,
        include: { buyer: true, supplier: true },
        orderBy: { lastMessageAt: 'desc' },
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.conversation.count({ where }),
    ]);
    const items = await Promise.all(rows.map((r) => this.view(r, id)));
    return Paginated.of(items, total, query);
  }

  /** Finds or opens the single thread between my business and the counterpart. */
  async start(user: AuthenticatedUser, input: StartConversationInput): Promise<ConversationView> {
    const context = await this.trade.forAny(user, input.businessId, true);
    const mine = context.business;
    const other = await this.prisma.business.findFirst({
      where: { id: input.counterpartBusinessId, deletedAt: null, status: 'VERIFIED' },
    });
    if (!other || other.id === mine.id) throw notFound();

    // The buyer/supplier roles of the pair come from the business types: one side must be a buyer
    // and the other a supplier (a BOTH business can be either).
    const mineIsBuyer = mine.type !== 'SUPPLIER' && other.type !== 'BUYER';
    const mineIsSupplier = mine.type !== 'BUYER' && other.type !== 'SUPPLIER';
    if (!mineIsBuyer && !mineIsSupplier) {
      throw new ApiException(
        400,
        ApiErrorCode.BAD_REQUEST,
        'Conversations are between a buyer and a supplier',
      );
    }
    const [buyerId, supplierId] = mineIsBuyer ? [mine.id, other.id] : [other.id, mine.id];
    const row = await this.prisma.conversation.upsert({
      where: {
        buyerBusinessId_supplierBusinessId: {
          buyerBusinessId: buyerId,
          supplierBusinessId: supplierId,
        },
      },
      update: {},
      create: { buyerBusinessId: buyerId, supplierBusinessId: supplierId },
      include: { buyer: true, supplier: true },
    });
    return this.view(row, mine.id);
  }

  /** Newest first (page 1 is the latest); clients reverse for display. */
  async messages(
    user: AuthenticatedUser,
    id: string,
    query: ListMessagesQuery,
  ): Promise<Paginated<MessageView>> {
    const { conversation, businessId } = await this.load(user, id, query.businessId, false);
    void conversation;
    const where = { conversationId: id };
    const [rows, total] = await Promise.all([
      this.prisma.message.findMany({
        where,
        include: { sender: { select: { fullName: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.message.count({ where }),
    ]);
    return Paginated.of(
      rows.map((m) => this.toMessage(m, businessId)),
      total,
      query,
    );
  }

  async send(user: AuthenticatedUser, id: string, input: SendMessageInput): Promise<MessageView> {
    const { conversation, businessId, business } = await this.load(
      user,
      id,
      input.businessId,
      true,
    );
    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId: id,
          senderId: user.id,
          senderBusinessId: businessId,
          body: input.body,
        },
        include: { sender: { select: { fullName: true } } },
      });
      await tx.conversation.update({ where: { id }, data: { lastMessageAt: created.createdAt } });
      return created;
    });
    const otherId =
      conversation.buyerBusinessId === businessId
        ? conversation.supplierBusinessId
        : conversation.buyerBusinessId;
    await this.notifications.notifyBusiness(otherId, {
      kind: 'MESSAGE',
      title: `New message from ${businessName(business)}`,
      body: input.body.length > 120 ? `${input.body.slice(0, 117)}...` : input.body,
      href: `/messages?c=${id}`,
    });
    return this.toMessage(message, businessId);
  }

  /** Marks everything the other side sent as read. */
  async markRead(
    user: AuthenticatedUser,
    id: string,
    query: TradeQuery,
  ): Promise<{ marked: number }> {
    const { businessId } = await this.load(user, id, query.businessId, false);
    const result = await this.prisma.message.updateMany({
      where: { conversationId: id, senderBusinessId: { not: businessId }, readAt: null },
      data: { readAt: new Date() },
    });
    return { marked: result.count };
  }

  private toMessage(
    m: Message & { sender: { fullName: string } },
    businessId: string,
  ): MessageView {
    return {
      id: m.id,
      conversationId: m.conversationId,
      body: m.body,
      mine: m.senderBusinessId === businessId,
      senderName: m.sender.fullName,
      createdAt: m.createdAt.toISOString(),
      readAt: m.readAt?.toISOString() ?? null,
    };
  }

  private async load(
    user: AuthenticatedUser,
    id: string,
    requestedBusinessId: string | undefined,
    write: boolean,
  ) {
    const context = await this.trade.forAny(user, requestedBusinessId, write);
    const conversation = await this.prisma.conversation.findUnique({ where: { id } });
    if (!conversation || !this.sideOf(conversation, context.business.id)) throw notFound();
    return { conversation, businessId: context.business.id, business: context.business };
  }
}
