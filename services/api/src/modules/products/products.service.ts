import { Injectable } from '@nestjs/common';
import type { Business, Prisma, Product } from '@makhzan/database';
import { ApiErrorCode, offsetFor, type ProductView } from '@makhzan/shared';
import type {
  CreateProductInput,
  ListProductsQuery,
  UpdateProductInput,
} from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { toSupplierRef } from '../trade/trade.mapper.js';
import { TradeAccessService } from '../trade/trade-access.service.js';

type ProductRow = Product & { supplier: Business };

const withSupplier = { supplier: true } as const;

export const toProductView = (p: ProductRow): ProductView => ({
  id: p.id,
  name: p.name,
  category: p.category,
  description: p.description,
  origin: p.origin,
  packaging: p.packaging,
  priceFrom: p.priceFrom.toFixed(2),
  priceTo: p.priceTo.toFixed(2),
  currency: p.currency,
  moq: p.moq.toFixed(2),
  leadTimeMinDays: p.leadTimeMinDays,
  leadTimeMaxDays: p.leadTimeMaxDays,
  isActive: p.isActive,
  supplier: toSupplierRef(p.supplier),
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

/** What any buyer may see: live listings of verified, undeleted suppliers. */
export const publiclyVisible: Prisma.ProductWhereInput = {
  isActive: true,
  deletedAt: null,
  supplier: { status: 'VERIFIED', deletedAt: null },
};

const notFound = () => new ApiException(404, ApiErrorCode.NOT_FOUND, 'Product not found');

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trade: TradeAccessService,
    private readonly audit: AuditService,
  ) {}

  async list(user: AuthenticatedUser, query: ListProductsQuery): Promise<Paginated<ProductView>> {
    let where: Prisma.ProductWhereInput;
    if (query.mine) {
      const { context } = await this.trade.forSide(user, 'SUPPLIER', query.businessId, false);
      where = { supplierBusinessId: context.business.id, deletedAt: null };
    } else {
      where = { ...publiclyVisible };
    }
    const and: Prisma.ProductWhereInput[] = [];
    if (query.category) and.push({ category: query.category });
    if (query.maxMoq) and.push({ moq: { lte: query.maxMoq } });
    if (query.maxPrice) and.push({ priceFrom: { lte: query.maxPrice } });
    if (query.search) {
      and.push({
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { origin: { contains: query.search, mode: 'insensitive' } },
          { supplier: { legalName: { contains: query.search, mode: 'insensitive' } } },
          { supplier: { tradeName: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    if (and.length) where = { AND: [where, ...and] };

    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: withSupplier,
        orderBy: [{ [query.sortBy]: query.sortOrder }, { id: 'asc' }],
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return Paginated.of(rows.map(toProductView), total, query);
  }

  async get(user: AuthenticatedUser, id: string): Promise<ProductView> {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: withSupplier,
    });
    if (!product) throw notFound();
    const visible =
      product.isActive && product.supplier.status === 'VERIFIED' && !product.supplier.deletedAt;
    if (!visible) {
      // Owners can still open their own unlisted products; everyone else gets the same 404.
      const member = await this.prisma.businessMember.findFirst({
        where: { businessId: product.supplierBusinessId, userId: user.id, status: 'ACTIVE' },
        select: { id: true },
      });
      if (!member) throw notFound();
    }
    return toProductView(product);
  }

  async create(
    user: AuthenticatedUser,
    input: CreateProductInput,
    meta: RequestMeta,
  ): Promise<ProductView> {
    const { context } = await this.trade.forSide(user, 'SUPPLIER', input.businessId, true);
    this.trade.assertVerified(context);
    const { businessId: _ignored, ...fields } = input;
    const product = await this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: { ...fields, supplierBusinessId: context.business.id },
        include: withSupplier,
      });
      await this.audit.record(
        {
          actorId: user.id,
          businessId: context.business.id,
          action: 'product.created',
          entityType: 'Product',
          entityId: created.id,
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return created;
    });
    return toProductView(product);
  }

  async update(
    user: AuthenticatedUser,
    id: string,
    input: UpdateProductInput,
    meta: RequestMeta,
  ): Promise<ProductView> {
    const { context } = await this.trade.forSide(user, 'SUPPLIER', input.businessId, true);
    const existing = await this.prisma.product.findFirst({
      where: { id, supplierBusinessId: context.business.id, deletedAt: null },
    });
    if (!existing) throw notFound();

    const { businessId: _ignored, ...changes } = input;
    const priceFrom = Number(changes.priceFrom ?? existing.priceFrom);
    const priceTo = Number(changes.priceTo ?? existing.priceTo);
    const leadMin = changes.leadTimeMinDays ?? existing.leadTimeMinDays;
    const leadMax = changes.leadTimeMaxDays ?? existing.leadTimeMaxDays;
    if (priceTo < priceFrom || leadMax < leadMin) {
      throw new ApiException(
        400,
        ApiErrorCode.VALIDATION_FAILED,
        'The highest price and longest lead time must not be below the lowest',
      );
    }
    if (changes.isActive === true) this.trade.assertVerified(context);

    const product = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: changes,
        include: withSupplier,
      });
      await this.audit.record(
        {
          actorId: user.id,
          businessId: context.business.id,
          action: 'product.updated',
          entityType: 'Product',
          entityId: id,
          metadata: { fields: Object.keys(changes) },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return updated;
    });
    return toProductView(product);
  }

  /** Soft delete: quotations and orders keep pointing at the product. */
  async remove(
    user: AuthenticatedUser,
    id: string,
    businessId: string | undefined,
    meta: RequestMeta,
  ): Promise<{ message: string }> {
    const { context } = await this.trade.forSide(user, 'SUPPLIER', businessId, true);
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.updateMany({
        where: { id, supplierBusinessId: context.business.id, deletedAt: null },
        data: { deletedAt: new Date(), isActive: false },
      });
      if (updated.count === 1) {
        await this.audit.record(
          {
            actorId: user.id,
            businessId: context.business.id,
            action: 'product.deleted',
            entityType: 'Product',
            entityId: id,
            ipAddress: meta.ipAddress,
          },
          tx,
        );
      }
      return updated.count;
    });
    if (result === 0) throw notFound();
    return { message: 'Product removed' };
  }
}
