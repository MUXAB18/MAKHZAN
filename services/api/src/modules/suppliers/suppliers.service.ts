import { Injectable } from '@nestjs/common';
import { Prisma, type SupplierProfile } from '@makhzan/database';
import {
  ApiErrorCode,
  BusinessPermission,
  type SupplierProfileResponse,
  type SupplierProfileView,
} from '@makhzan/shared';
import type {
  CreateSupplierProfileInput,
  ProfileQuery,
  UpdateSupplierProfileInput,
} from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { BusinessAccessService } from '../businesses/business-access.service.js';
import { toBusinessDetail } from '../businesses/business.mapper.js';
import { BusinessesService, duplicateBusiness } from '../businesses/businesses.service.js';

export const toSupplierProfileView = (p: SupplierProfile): SupplierProfileView => ({
  businessId: p.businessId,
  exportExperienceYears: p.exportExperienceYears,
  availableCommodities: p.availableCommodities,
  monthlySupplyCapacity: p.monthlySupplyCapacity?.toString() ?? null,
  operatingMarkets: p.operatingMarkets,
  certifications: p.certifications,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

const SIDE = 'SUPPLIER' as const;
const noProfile = () => new ApiException(404, ApiErrorCode.NOT_FOUND, 'Supplier profile not found');

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: BusinessAccessService,
    private readonly businesses: BusinessesService,
    private readonly audit: AuditService,
  ) {}

  async get(user: AuthenticatedUser, query: ProfileQuery): Promise<SupplierProfileResponse> {
    const context = await this.access.resolveForSide(
      user,
      SIDE,
      query.businessId,
      BusinessPermission.BUSINESS_READ,
    );
    const profile = await this.prisma.supplierProfile.findUnique({
      where: { businessId: context.business.id },
    });
    if (!profile) throw noProfile();
    return {
      business: toBusinessDetail(context.business, context.membership, context.permissions),
      profile: toSupplierProfileView(profile),
    };
  }

  async create(
    user: AuthenticatedUser,
    input: CreateSupplierProfileInput,
    meta: RequestMeta,
  ): Promise<SupplierProfileResponse> {
    const context = await this.access.resolveForSide(
      user,
      SIDE,
      input.businessId,
      BusinessPermission.PROFILE_MANAGE,
    );
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.supplierProfile.create({
          data: {
            businessId: context.business.id,
            exportExperienceYears: input.exportExperienceYears,
            availableCommodities: input.availableCommodities,
            monthlySupplyCapacity: input.monthlySupplyCapacity,
            operatingMarkets: input.operatingMarkets,
            certifications: input.certifications,
          },
        });
        await this.audit.record(
          {
            actorId: user.id,
            businessId: context.business.id,
            action: 'supplier_profile.created',
            entityType: 'SupplierProfile',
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
          'This business already has a supplier profile',
        );
      }
      throw error;
    }
    return this.get(user, { businessId: context.business.id });
  }

  async update(
    user: AuthenticatedUser,
    input: UpdateSupplierProfileInput,
    meta: RequestMeta,
  ): Promise<SupplierProfileResponse> {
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
        const existing = await tx.supplierProfile.findUnique({ where: { businessId } });
        if (!existing) throw noProfile();

        const data: Prisma.SupplierProfileUpdateInput = {};
        const fields: string[] = [];
        const set = (name: keyof Prisma.SupplierProfileUpdateInput, value: unknown) => {
          if (value === undefined) return;
          (data as Record<string, unknown>)[name] = value;
          fields.push(name);
        };
        set('exportExperienceYears', input.exportExperienceYears);
        set('availableCommodities', input.availableCommodities);
        set('monthlySupplyCapacity', input.monthlySupplyCapacity);
        set('operatingMarkets', input.operatingMarkets);
        set('certifications', input.certifications);
        if (fields.length > 0) {
          await tx.supplierProfile.update({ where: { businessId }, data });
          await this.audit.record(
            {
              actorId: user.id,
              businessId,
              action: 'supplier_profile.updated',
              entityType: 'SupplierProfile',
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
