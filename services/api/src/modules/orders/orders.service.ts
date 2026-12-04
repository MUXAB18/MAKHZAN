import { Injectable } from '@nestjs/common';
import type { Business, Order, Product, Prisma } from '@makhzan/database';
import {
  ApiErrorCode,
  offsetFor,
  orderReference,
  type OrderView,
  type TradeSide,
} from '@makhzan/shared';
import type { ListOrdersQuery, TradeQuery, UpdateOrderStatusInput } from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  businessName,
  dateOnly,
  parseDateOnly,
  toPartyRef,
  toProductRef,
  toSupplierRef,
} from '../trade/trade.mapper.js';
import { TradeAccessService } from '../trade/trade-access.service.js';

const include = { product: true, buyer: true, supplier: true } satisfies Prisma.OrderInclude;
type Row = Order & { product: Product; buyer: Business; supplier: Business };

export const toOrderView = (o: Row): OrderView => ({
  id: o.id,
  orderNumber: o.orderNumber,
  reference: orderReference(o.orderNumber),
  quotationId: o.quotationId,
  product: toProductRef(o.product),
  buyer: toPartyRef(o.buyer),
  supplier: toSupplierRef(o.supplier),
  quantity: o.quantity.toFixed(2),
  unitPrice: o.unitPrice.toFixed(2),
  totalPrice: o.totalPrice.toFixed(2),
  currency: o.currency,
  incoterm: o.incoterm,
  destinationPort: o.destinationPort,
  status: o.status,
  eta: dateOnly(o.eta),
  shippedAt: o.shippedAt?.toISOString() ?? null,
  deliveredAt: o.deliveredAt?.toISOString() ?? null,
  createdAt: o.createdAt.toISOString(),
  updatedAt: o.updatedAt.toISOString(),
});

const notFound = () => new ApiException(404, ApiErrorCode.NOT_FOUND, 'Order not found');

/** Allowed supplier-driven transitions. */
const NEXT: Record<string, readonly string[]> = {
  PREPARING: ['IN_TRANSIT', 'CANCELLED'],
  IN_TRANSIT: ['DELIVERED', 'CANCELLED'],
};

const MESSAGES = {
  IN_TRANSIT: ['Shipment departed', 'is now in transit.'],
  DELIVERED: ['Order delivered', 'was delivered.'],
  CANCELLED: ['Order cancelled', 'was cancelled by the supplier.'],
} as const;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trade: TradeAccessService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(user: AuthenticatedUser, query: ListOrdersQuery): Promise<Paginated<OrderView>> {
    const { side, context } = await this.trade.forSide(user, query.side, query.businessId, false);
    const where: Prisma.OrderWhereInput = {
      ...(side === 'BUYER'
        ? { buyerBusinessId: context.business.id }
        : { supplierBusinessId: context.business.id }),
      ...(query.status && { status: query.status }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include,
        orderBy: [{ createdAt: query.sortOrder }, { id: 'asc' }],
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);
    return Paginated.of(rows.map(toOrderView), total, query);
  }

  async get(user: AuthenticatedUser, id: string, query: TradeQuery): Promise<OrderView> {
    const { row } = await this.load(user, id, query.businessId, false);
    return toOrderView(row);
  }

  async updateStatus(
    user: AuthenticatedUser,
    id: string,
    input: UpdateOrderStatusInput,
    meta: RequestMeta,
  ): Promise<OrderView> {
    const { row, side } = await this.load(user, id, input.businessId, true);
    if (side !== 'SUPPLIER') throw notFound();

    let eta: Date | undefined;
    if (input.eta) {
      const parsed = parseDateOnly(input.eta);
      if (!parsed) {
        throw new ApiException(400, ApiErrorCode.VALIDATION_FAILED, 'Use a real date for eta');
      }
      eta = parsed;
    }
    const allowed = NEXT[row.status] ?? [];
    if (!allowed.includes(input.status)) {
      throw new ApiException(
        409,
        ApiErrorCode.CONFLICT,
        `An order that is ${row.status.toLowerCase().replace('_', ' ')} cannot become ${input.status.toLowerCase().replace('_', ' ')}`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      // Conditional on the status we read, so two concurrent updates cannot both succeed.
      const result = await tx.order.updateMany({
        where: { id, status: row.status },
        data: {
          status: input.status,
          ...(input.status === 'IN_TRANSIT' && { shippedAt: now }),
          ...(input.status === 'DELIVERED' && { deliveredAt: now }),
          ...(eta && { eta }),
        },
      });
      if (result.count === 0) {
        throw new ApiException(409, ApiErrorCode.CONFLICT, 'The order was just updated; reload it');
      }
      await this.audit.record(
        {
          actorId: user.id,
          businessId: row.supplierBusinessId,
          action: `order.${input.status.toLowerCase()}`,
          entityType: 'Order',
          entityId: id,
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return tx.order.findUniqueOrThrow({ where: { id }, include });
    });

    const [title, tail] = MESSAGES[input.status];
    await this.notifications.notifyBusiness(row.buyerBusinessId, {
      kind: 'ORDER',
      title,
      body: `Order ${orderReference(row.orderNumber)} from ${businessName(row.supplier)} ${tail}`,
      href: `/order/${id}`,
    });
    return toOrderView(updated);
  }

  private async load(
    user: AuthenticatedUser,
    id: string,
    businessId: string | undefined,
    write: boolean,
  ): Promise<{ row: Row; side: TradeSide }> {
    const context = await this.trade.forAny(user, businessId, write);
    const row = await this.prisma.order.findUnique({ where: { id }, include });
    if (!row) throw notFound();
    if (row.buyerBusinessId === context.business.id) return { row, side: 'BUYER' };
    if (row.supplierBusinessId === context.business.id) return { row, side: 'SUPPLIER' };
    throw notFound();
  }
}
