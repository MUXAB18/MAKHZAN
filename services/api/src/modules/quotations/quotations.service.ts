import { Injectable } from '@nestjs/common';
import { Prisma, type Business, type Order, type Product, type Quotation } from '@makhzan/database';
import {
  ApiErrorCode,
  offsetFor,
  type QuotationStatus,
  type QuotationView,
  type TradeSide,
} from '@makhzan/shared';
import type {
  CreateQuotationInput,
  ListQuotationsQuery,
  RespondQuotationInput,
  TradeQuery,
} from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { publiclyVisible } from '../products/products.service.js';
import {
  businessName,
  dateOnly,
  parseDateOnly,
  toPartyRef,
  toProductRef,
  toSupplierRef,
} from '../trade/trade.mapper.js';
import { TradeAccessService } from '../trade/trade-access.service.js';

const include = {
  product: true,
  buyer: true,
  supplier: true,
  order: { select: { id: true } },
} satisfies Prisma.QuotationInclude;

type Row = Quotation & {
  product: Product;
  buyer: Business;
  supplier: Business;
  order: Pick<Order, 'id'> | null;
};

/** A priced quotation past its validity is reported as EXPIRED without needing a background job. */
export function effectiveStatus(q: Pick<Quotation, 'status' | 'validUntil'>): QuotationStatus {
  return q.status === 'QUOTED' && q.validUntil && q.validUntil.getTime() < Date.now()
    ? 'EXPIRED'
    : q.status;
}

export const toQuotationView = (q: Row): QuotationView => ({
  id: q.id,
  status: effectiveStatus(q),
  product: toProductRef(q.product),
  buyer: toPartyRef(q.buyer),
  supplier: toSupplierRef(q.supplier),
  quantity: q.quantity.toFixed(2),
  incoterm: q.incoterm,
  destinationPort: q.destinationPort,
  neededBy: dateOnly(q.neededBy),
  wantsSample: q.wantsSample,
  notes: q.notes,
  unitPrice: q.unitPrice?.toFixed(2) ?? null,
  totalPrice: q.totalPrice?.toFixed(2) ?? null,
  currency: q.currency,
  validUntil: q.validUntil?.toISOString() ?? null,
  supplierNote: q.supplierNote,
  respondedAt: q.respondedAt?.toISOString() ?? null,
  orderId: q.order?.id ?? null,
  createdAt: q.createdAt.toISOString(),
  updatedAt: q.updatedAt.toISOString(),
});

const notFound = () => new ApiException(404, ApiErrorCode.NOT_FOUND, 'Quotation not found');
const conflict = (message: string) => new ApiException(409, ApiErrorCode.CONFLICT, message);

@Injectable()
export class QuotationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trade: TradeAccessService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(
    user: AuthenticatedUser,
    query: ListQuotationsQuery,
  ): Promise<Paginated<QuotationView>> {
    const { side, context } = await this.trade.forSide(user, query.side, query.businessId, false);
    const mine: Prisma.QuotationWhereInput =
      side === 'BUYER'
        ? { buyerBusinessId: context.business.id }
        : { supplierBusinessId: context.business.id };
    const now = new Date();
    const status: Prisma.QuotationWhereInput = !query.status
      ? {}
      : query.status === 'EXPIRED'
        ? { OR: [{ status: 'EXPIRED' }, { status: 'QUOTED', validUntil: { lt: now } }] }
        : query.status === 'QUOTED'
          ? { status: 'QUOTED', validUntil: { gte: now } }
          : { status: query.status };
    const where: Prisma.QuotationWhereInput = { AND: [mine, status] };

    const [rows, total] = await Promise.all([
      this.prisma.quotation.findMany({
        where,
        include,
        orderBy: [{ createdAt: query.sortOrder }, { id: 'asc' }],
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.quotation.count({ where }),
    ]);
    return Paginated.of(rows.map(toQuotationView), total, query);
  }

  async get(user: AuthenticatedUser, id: string, query: TradeQuery): Promise<QuotationView> {
    const { row } = await this.load(user, id, query.businessId, false);
    return toQuotationView(row);
  }

  async create(
    user: AuthenticatedUser,
    input: CreateQuotationInput,
    meta: RequestMeta,
  ): Promise<QuotationView> {
    const { context } = await this.trade.forSide(user, 'BUYER', input.businessId, true);
    this.trade.assertVerified(context);

    const product = await this.prisma.product.findFirst({
      where: { id: input.productId, ...publiclyVisible },
    });
    if (!product) throw new ApiException(404, ApiErrorCode.NOT_FOUND, 'Product not found');
    if (product.supplierBusinessId === context.business.id) {
      throw new ApiException(
        400,
        ApiErrorCode.BAD_REQUEST,
        'You cannot request a quotation from your own business',
      );
    }
    if (new Prisma.Decimal(input.quantity).lt(product.moq)) {
      throw new ApiException(
        422,
        ApiErrorCode.UNPROCESSABLE_ENTITY,
        `The minimum order for this product is ${product.moq.toFixed(2)} MT`,
      );
    }
    const neededBy = parseDateOnly(input.neededBy);
    const today = parseDateOnly(new Date().toISOString().slice(0, 10)) as Date;
    if (!neededBy || neededBy.getTime() <= today.getTime()) {
      throw new ApiException(
        422,
        ApiErrorCode.UNPROCESSABLE_ENTITY,
        'The needed-by date must be a future date',
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const quotation = await tx.quotation.create({
        data: {
          productId: product.id,
          buyerBusinessId: context.business.id,
          supplierBusinessId: product.supplierBusinessId,
          requestedById: user.id,
          quantity: input.quantity,
          incoterm: input.incoterm,
          destinationPort: input.destinationPort,
          neededBy,
          wantsSample: input.wantsSample ?? false,
          notes: input.notes,
          currency: product.currency,
        },
        include,
      });
      await this.audit.record(
        {
          actorId: user.id,
          businessId: context.business.id,
          action: 'quotation.requested',
          entityType: 'Quotation',
          entityId: quotation.id,
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return quotation;
    });

    await this.notifications.notifyBusiness(product.supplierBusinessId, {
      kind: 'QUOTE',
      title: 'New quotation request',
      body: `${businessName(context.business)} asked for ${input.quantity} MT of ${product.name}.`,
      href: `/quote/${created.id}`,
    });
    return toQuotationView(created);
  }

  /** Supplier prices a request (or revises a price the buyer has not accepted yet). */
  async respond(
    user: AuthenticatedUser,
    id: string,
    input: RespondQuotationInput,
    meta: RequestMeta,
  ): Promise<QuotationView> {
    const { row, side } = await this.load(user, id, input.businessId, true);
    if (side !== 'SUPPLIER') throw notFound();
    this.trade.assertVerified({ business: row.supplier });

    const unitPrice = new Prisma.Decimal(input.unitPrice);
    const validUntil = new Date(Date.now() + input.validDays * 86_400_000);
    // Conditional update so a buyer accepting at the same moment cannot be overwritten.
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.quotation.updateMany({
        where: { id, status: { in: ['REQUESTED', 'QUOTED'] } },
        data: {
          status: 'QUOTED',
          unitPrice,
          totalPrice: unitPrice.mul(row.quantity).toDecimalPlaces(2),
          validUntil,
          supplierNote: input.supplierNote ?? null,
          respondedAt: new Date(),
          respondedById: user.id,
        },
      });
      if (result.count === 0) throw conflict('This quotation can no longer be priced');
      await this.audit.record(
        {
          actorId: user.id,
          businessId: row.supplierBusinessId,
          action: 'quotation.quoted',
          entityType: 'Quotation',
          entityId: id,
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return tx.quotation.findUniqueOrThrow({ where: { id }, include });
    });

    await this.notifications.notifyBusiness(row.buyerBusinessId, {
      kind: 'QUOTE',
      title: 'Quotation ready',
      body: `${businessName(row.supplier)} priced your request for ${row.product.name}.`,
      href: `/quote/${id}`,
    });
    return toQuotationView(updated);
  }

  /** Buyer accepts a live quotation; this creates the order. */
  async accept(
    user: AuthenticatedUser,
    id: string,
    query: TradeQuery,
    meta: RequestMeta,
  ): Promise<QuotationView> {
    const { row, side } = await this.load(user, id, query.businessId, true);
    if (side !== 'BUYER') throw notFound();
    if (effectiveStatus(row) === 'EXPIRED') throw conflict('This quotation has expired');

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.quotation.updateMany({
        where: { id, status: 'QUOTED', validUntil: { gte: new Date() } },
        data: { status: 'ACCEPTED' },
      });
      if (result.count === 0) throw conflict('This quotation can no longer be accepted');
      await tx.order.create({
        data: {
          quotationId: id,
          productId: row.productId,
          buyerBusinessId: row.buyerBusinessId,
          supplierBusinessId: row.supplierBusinessId,
          quantity: row.quantity,
          unitPrice: row.unitPrice as Prisma.Decimal,
          totalPrice: row.totalPrice as Prisma.Decimal,
          currency: row.currency,
          incoterm: row.incoterm,
          destinationPort: row.destinationPort,
          eta: row.neededBy,
        },
      });
      await this.audit.record(
        {
          actorId: user.id,
          businessId: row.buyerBusinessId,
          action: 'quotation.accepted',
          entityType: 'Quotation',
          entityId: id,
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return tx.quotation.findUniqueOrThrow({ where: { id }, include });
    });

    await this.notifications.notifyBusiness(row.supplierBusinessId, {
      kind: 'ORDER',
      title: 'Quotation accepted',
      body: `${businessName(row.buyer)} accepted your quote for ${row.product.name}. A new order was created.`,
      href: `/order/${updated.order?.id ?? ''}`,
    });
    return toQuotationView(updated);
  }

  /** Either side may turn a quotation down (the supplier before it is accepted, the buyer once priced). */
  async decline(
    user: AuthenticatedUser,
    id: string,
    query: TradeQuery,
    meta: RequestMeta,
  ): Promise<QuotationView> {
    const { row, side } = await this.load(user, id, query.businessId, true);
    const allowed: QuotationStatus[] = side === 'SUPPLIER' ? ['REQUESTED', 'QUOTED'] : ['QUOTED'];
    return this.close(user, row, side, 'DECLINED', allowed, 'quotation.declined', meta);
  }

  /** Buyer withdraws their own request. */
  async cancel(
    user: AuthenticatedUser,
    id: string,
    query: TradeQuery,
    meta: RequestMeta,
  ): Promise<QuotationView> {
    const { row, side } = await this.load(user, id, query.businessId, true);
    if (side !== 'BUYER') throw notFound();
    return this.close(
      user,
      row,
      side,
      'CANCELLED',
      ['REQUESTED', 'QUOTED'],
      'quotation.cancelled',
      meta,
    );
  }

  private async close(
    user: AuthenticatedUser,
    row: Row,
    side: TradeSide,
    status: 'DECLINED' | 'CANCELLED',
    from: Quotation['status'][],
    action: string,
    meta: RequestMeta,
  ): Promise<QuotationView> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.quotation.updateMany({
        where: { id: row.id, status: { in: from } },
        data: { status },
      });
      if (result.count === 0)
        throw conflict(`This quotation can no longer be ${status.toLowerCase()}`);
      await this.audit.record(
        {
          actorId: user.id,
          businessId: side === 'BUYER' ? row.buyerBusinessId : row.supplierBusinessId,
          action,
          entityType: 'Quotation',
          entityId: row.id,
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return tx.quotation.findUniqueOrThrow({ where: { id: row.id }, include });
    });

    const other = side === 'BUYER' ? row.supplierBusinessId : row.buyerBusinessId;
    const actor = side === 'BUYER' ? row.buyer : row.supplier;
    await this.notifications.notifyBusiness(other, {
      kind: 'QUOTE',
      title: status === 'DECLINED' ? 'Quotation declined' : 'Request withdrawn',
      body: `${businessName(actor)} ${status === 'DECLINED' ? 'declined' : 'withdrew'} the quotation for ${row.product.name}.`,
      href: `/quote/${row.id}`,
    });
    return toQuotationView(updated);
  }

  /** Loads a quotation the caller is a party to; returns which side they are. */
  private async load(
    user: AuthenticatedUser,
    id: string,
    businessId: string | undefined,
    write: boolean,
  ): Promise<{ row: Row; side: TradeSide }> {
    const context = await this.trade.forAny(user, businessId, write);
    const row = await this.prisma.quotation.findUnique({ where: { id }, include });
    if (!row) throw notFound();
    if (row.buyerBusinessId === context.business.id) return { row, side: 'BUYER' };
    if (row.supplierBusinessId === context.business.id) return { row, side: 'SUPPLIER' };
    throw notFound();
  }
}
