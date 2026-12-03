import { Injectable } from '@nestjs/common';
import { Prisma, type Business } from '@makhzan/database';
import {
  ApiErrorCode,
  BusinessPermission,
  offsetFor,
  rolesForBusinessType,
  type BusinessDetail,
  type BusinessSummary,
} from '@makhzan/shared';
import type {
  CreateBusinessInput,
  ListBusinessesQuery,
  UpdateBusinessInput,
} from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import type { RequestMeta } from '../auth/request-meta.js';
import {
  BusinessAccessService,
  businessWithProfiles,
  type BusinessContext,
} from './business-access.service.js';
import { toBusinessDetail, toBusinessSummary } from './business.mapper.js';

/** Fields that identify the legal entity: locked once the business has been submitted for review. */
const IDENTITY_FIELDS = ['legalName', 'country', 'registrationNumber', 'taxNumber'] as const;
const LOCKED_STATUSES = new Set(['PENDING_REVIEW', 'UNDER_REVIEW', 'VERIFIED']);

export const duplicateBusiness = () =>
  new ApiException(
    409,
    ApiErrorCode.ALREADY_EXISTS,
    'A business with this name or registration number already exists in this country',
  );

@Injectable()
export class BusinessesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: BusinessAccessService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Creates the business, its OWNER membership and the platform role the account type needs,
   * together with the audit entry, in one transaction.
   */
  async create(
    user: AuthenticatedUser,
    input: CreateBusinessInput,
    meta: RequestMeta,
  ): Promise<BusinessDetail> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const business = await tx.business.create({
          data: {
            legalName: input.legalName,
            tradeName: input.displayName,
            type: input.businessType,
            country: input.country,
            city: input.city,
            addressLine: input.address,
            website: input.website,
            email: input.email,
            phone: input.phone,
            taxNumber: input.taxNumber,
            registrationNumber: input.registrationNumber,
            members: {
              create: { userId: user.id, role: 'OWNER', status: 'ACTIVE', joinedAt: new Date() },
            },
          },
          include: { ...businessWithProfiles, members: { where: { userId: user.id } } },
        });

        // The platform role is derived from the account type chosen here, never from the request body.
        const roles = await tx.role.findMany({
          where: { key: { in: rolesForBusinessType(input.businessType) } },
        });
        await tx.userRole.createMany({
          data: roles.map((role) => ({ userId: user.id, roleId: role.id })),
          skipDuplicates: true,
        });

        await this.audit.record(
          {
            actorId: user.id,
            businessId: business.id,
            action: 'business.created',
            entityType: 'Business',
            entityId: business.id,
            metadata: { businessType: input.businessType, country: input.country },
            ipAddress: meta.ipAddress,
          },
          tx,
        );
        return toBusinessDetail(business, business.members[0] ?? null);
      });
    } catch (error) {
      this.rethrowDuplicate(error);
      throw error;
    }
  }

  /** Only businesses the caller is a member of (accepted or still invited). */
  async list(
    user: AuthenticatedUser,
    query: ListBusinessesQuery,
  ): Promise<Paginated<BusinessSummary>> {
    const where: Prisma.BusinessWhereInput = {
      deletedAt: null,
      members: { some: { userId: user.id, status: { in: ['ACTIVE', 'INVITED', 'SUSPENDED'] } } },
      ...(query.businessType && { type: query.businessType }),
      ...(query.verificationStatus && { status: query.verificationStatus }),
      ...(query.search && {
        OR: [
          { legalName: { contains: query.search, mode: 'insensitive' } },
          { tradeName: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.business.findMany({
        where,
        include: { members: { where: { userId: user.id } } },
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.business.count({ where }),
    ]);
    return Paginated.of(
      rows.map((b) => toBusinessSummary(b, b.members[0] ?? null)),
      total,
      query,
    );
  }

  async get(user: AuthenticatedUser, businessId: string): Promise<BusinessDetail> {
    const { business, membership, permissions } = await this.access.requireReadAccess(
      user,
      businessId,
    );
    return toBusinessDetail(business, membership, permissions);
  }

  async update(
    user: AuthenticatedUser,
    businessId: string,
    input: UpdateBusinessInput,
    meta: RequestMeta,
  ): Promise<BusinessDetail> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.access.lock(tx, businessId);
        const context = await this.access.requireMember(
          user,
          businessId,
          BusinessPermission.BUSINESS_UPDATE,
          tx,
        );
        await this.applyUpdate(tx, context, input, user, meta);
        const fresh = await this.access.requireMember(
          user,
          businessId,
          BusinessPermission.BUSINESS_READ,
          tx,
        );
        return toBusinessDetail(fresh.business, fresh.membership, fresh.permissions);
      });
    } catch (error) {
      this.rethrowDuplicate(error);
      throw error;
    }
  }

  /**
   * Applies a validated patch to an authorized business inside the caller's transaction and writes
   * the audit entry (field NAMES only). Shared by the business and the profile endpoints.
   */
  async applyUpdate(
    tx: Prisma.TransactionClient,
    { business }: BusinessContext,
    input: UpdateBusinessInput,
    actor: Pick<AuthenticatedUser, 'id'>,
    meta: RequestMeta,
  ): Promise<string[]> {
    const data: Prisma.BusinessUpdateInput = {};
    const changed: string[] = [];
    const set = <K extends keyof Business>(field: string, column: K, value: unknown) => {
      if (value === undefined) return;
      (data as Record<string, unknown>)[column as string] = value;
      changed.push(field);
    };

    const identityChange = IDENTITY_FIELDS.some(
      (f) => input[f] !== undefined && input[f] !== business[f],
    );
    if (identityChange && LOCKED_STATUSES.has(business.status)) {
      throw new ApiException(
        409,
        ApiErrorCode.CONFLICT,
        'Legal name, country, registration and tax numbers cannot be changed after the business was submitted for verification',
      );
    }

    set('legalName', 'legalName', input.legalName);
    set('country', 'country', input.country);
    set('displayName', 'tradeName', input.displayName);
    set('city', 'city', input.city);
    set('address', 'addressLine', input.address);
    set('website', 'website', input.website);
    set('email', 'email', input.email);
    set('phone', 'phone', input.phone);
    set('taxNumber', 'taxNumber', input.taxNumber);
    set('registrationNumber', 'registrationNumber', input.registrationNumber);
    if (changed.length === 0) return changed;

    await tx.business.update({ where: { id: business.id }, data });
    await this.audit.record(
      {
        actorId: actor.id,
        businessId: business.id,
        action: 'business.updated',
        entityType: 'Business',
        entityId: business.id,
        metadata: { fields: changed },
        ipAddress: meta.ipAddress,
      },
      tx,
    );
    return changed;
  }

  private rethrowDuplicate(error: unknown): void {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw duplicateBusiness();
    }
  }
}
