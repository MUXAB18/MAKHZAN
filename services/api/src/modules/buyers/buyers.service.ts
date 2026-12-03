import { Injectable } from '@nestjs/common';
import { Prisma, type BuyerProfile } from '@makhzan/database';
import {
  ApiErrorCode,
  BusinessPermission,
  type BuyerProfileResponse,
  type BuyerProfileView,
} from '@makhzan/shared';
import type {
  CreateBuyerProfileInput,
  ProfileQuery,
  UpdateBuyerProfileInput,
} from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { BusinessAccessService } from '../businesses/business-access.service.js';
import { toBusinessDetail } from '../businesses/business.mapper.js';
import { BusinessesService, duplicateBusiness } from '../businesses/businesses.service.js';

export const toBuyerProfileView = (p: BuyerProfile): BuyerProfileView => ({
  businessId: p.businessId,
  preferredCommodities: p.preferredCommodities,
  destinationCountries: p.destinationCountries,
  monthlyPurchaseVolume: p.monthlyPurchaseVolume?.toString() ?? null,
  purchaseRequirements: p.purchaseRequirements,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

const SIDE = 'BUYER' as const;
const noProfile = () => new ApiException(404, ApiErrorCode.NOT_FOUND, 'Buyer profile not found');

@Injectable()
export class BuyersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: BusinessAccessService,
    private readonly businesses: BusinessesService,
    private readonly audit: AuditService,
  ) {}

  async get(user: AuthenticatedUser, query: ProfileQuery): Promise<BuyerProfileResponse> {
    const context = await this.access.resolveForSide(
      user,
      SIDE,
      query.businessId,
      BusinessPermission.BUSINESS_READ,
    );
    const profile = await this.prisma.buyerProfile.findUnique({
      where: { businessId: context.business.id },
    });
    if (!profile) throw noProfile();
    return {
      business: toBusinessDetail(context.business, context.membership, context.permissions),
      profile: toBuyerProfileView(profile),
    };
  }

  async create(
    user: AuthenticatedUser,
    input: CreateBuyerProfileInput,
    meta: RequestMeta,
  ): Promise<BuyerProfileResponse> {
    const context = await this.access.resolveForSide(
      user,
      SIDE,
      input.businessId,
      BusinessPermission.PROFILE_MANAGE,
    );
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.buyerProfile.create({
          data: {
            businessId: context.business.id,
            preferredCommodities: input.preferredCommodities,
            destinationCountries: input.destinationCountries,
            monthlyPurchaseVolume: input.monthlyPurchaseVolume,
            purchaseRequirements: input.purchaseRequirements,
          },
        });
        await this.audit.record(
          {
            actorId: user.id,
            businessId: context.business.id,
            action: 'buyer_profile.created',
            entityType: 'BuyerProfile',
            entityId: context.business.id,
            ipAddress: meta.ipAddress,
          },
          tx,
        );
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiException(
          409,
          ApiErrorCode.ALREADY_EXISTS,
          'This business already has a buyer profile',
        );
      }
      throw error;
    }
    return this.get(user, { businessId: context.business.id });
  }

  async update(
    user: AuthenticatedUser,
    input: UpdateBuyerProfileInput,
    meta: RequestMeta,
  ): Promise<BuyerProfileResponse> {
    const context = await this.access.resolveForSide(
      user,
      SIDE,
      input.businessId,
      BusinessPermission.PROFILE_MANAGE,
    );
    const businessId = context.business.id;

    try {
      await this.prisma.$transaction(async (tx) => {
        await this.access.lock(tx, businessId);
        const existing = await tx.buyerProfile.findUnique({ where: { businessId } });
        if (!existing) throw noProfile();

        const data: Prisma.BuyerProfileUpdateInput = {};
        const fields: string[] = [];
        const set = (name: keyof Prisma.BuyerProfileUpdateInput, value: unknown) => {
          if (value === undefined) return;
          (data as Record<string, unknown>)[name] = value;
          fields.push(name);
        };
        set('preferredCommodities', input.preferredCommodities);
        set('destinationCountries', input.destinationCountries);
        set('monthlyPurchaseVolume', input.monthlyPurchaseVolume);
        set('purchaseRequirements', input.purchaseRequirements);
        if (fields.length > 0) {
          await tx.buyerProfile.update({ where: { businessId }, data });
          await this.audit.record(
            {
              actorId: user.id,
              businessId,
              action: 'buyer_profile.updated',
              entityType: 'BuyerProfile',
              entityId: businessId,
              metadata: { fields },
              ipAddress: meta.ipAddress,
            },
            tx,
          );
        }
        if (input.business)
          await this.businesses.applyUpdate(tx, context, input.business, user, meta);
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw duplicateBusiness();
      }
      throw error;
    }
    return this.get(user, { businessId });
  }
}
