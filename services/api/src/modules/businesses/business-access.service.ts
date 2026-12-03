import { Injectable } from '@nestjs/common';
import type { Business, BusinessMember, Prisma } from '@makhzan/database';
import {
  ApiErrorCode,
  BusinessPermission,
  businessPermissionsFor,
  type BusinessType,
} from '@makhzan/shared';
import { ApiException } from '../../common/errors/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';

export type BusinessWithProfiles = Prisma.BusinessGetPayload<{
  include: { buyerProfile: { select: { id: true } }; supplierProfile: { select: { id: true } } };
}>;

/** A resolved, authorized view of "this user acting on this business". */
export interface BusinessContext {
  business: BusinessWithProfiles;
  /** Null only for platform staff reading a business they are not a member of. */
  membership: BusinessMember | null;
  permissions: BusinessPermission[];
}

const notFound = () => new ApiException(404, ApiErrorCode.NOT_FOUND, 'Business not found');

export const businessWithProfiles = {
  buyerProfile: { select: { id: true } },
  supplierProfile: { select: { id: true } },
} as const;

/**
 * The single place that decides whether a user may act on a business. Business ids always come
 * from the URL or body, so they are NEVER trusted: every access is resolved through the caller's
 * own membership row in the database. Non-members get the same 404 as a missing business, so the
 * existence of other businesses cannot be probed (IDOR).
 */
@Injectable()
export class BusinessAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /** The caller must be an ACTIVE member holding `permission` in the business. */
  async requireMember(
    user: Pick<AuthenticatedUser, 'id'>,
    businessId: string,
    permission: BusinessPermission,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<BusinessContext> {
    const business = await db.business.findFirst({
      where: { id: businessId, deletedAt: null },
      include: businessWithProfiles,
    });
    if (!business) throw notFound();

    const membership = await db.businessMember.findUnique({
      where: { businessId_userId: { businessId, userId: user.id } },
    });
    if (!membership || membership.status === 'INVITED') throw notFound();
    if (membership.status === 'SUSPENDED') {
      throw new ApiException(
        403,
        ApiErrorCode.FORBIDDEN,
        'Your membership of this business is suspended',
      );
    }

    const permissions = businessPermissionsFor(membership.role);
    if (!permissions.includes(permission)) {
      throw new ApiException(
        403,
        ApiErrorCode.FORBIDDEN,
        'You do not have permission to perform this action for this business',
      );
    }
    return { business, membership, permissions };
  }

  /**
   * Read access: an ACTIVE member, or platform staff holding the `business:read` permission
   * (read-only, they get no business-level permissions).
   */
  async requireReadAccess(
    user: Pick<AuthenticatedUser, 'id' | 'permissions'>,
    businessId: string,
  ): Promise<BusinessContext> {
    try {
      return await this.requireMember(user, businessId, BusinessPermission.BUSINESS_READ);
    } catch (error) {
      if (!user.permissions.includes('business:read')) throw error;
      const business = await this.prisma.business.findFirst({
        where: { id: businessId, deletedAt: null },
        include: businessWithProfiles,
      });
      if (!business) throw notFound();
      return { business, membership: null, permissions: [] };
    }
  }

  /**
   * Resolves which of the caller's businesses a buyer/supplier profile request is about.
   * With an explicit id the caller must be a member holding `permission`; without one the caller
   * must have exactly one business of that side.
   */
  async resolveForSide(
    user: Pick<AuthenticatedUser, 'id'>,
    side: 'BUYER' | 'SUPPLIER',
    requestedId: string | undefined,
    permission: BusinessPermission,
  ): Promise<BusinessContext> {
    let businessId = requestedId;
    if (!businessId) {
      const sides: BusinessType[] = [side, 'BOTH'];
      const memberships = await this.prisma.businessMember.findMany({
        where: {
          userId: user.id,
          status: 'ACTIVE',
          business: { deletedAt: null, type: { in: sides } },
        },
        select: { businessId: true },
        take: 2,
      });
      if (memberships.length === 0) {
        throw new ApiException(
          404,
          ApiErrorCode.NOT_FOUND,
          `You have no ${side.toLowerCase()} business`,
        );
      }
      if (memberships.length > 1) {
        throw new ApiException(
          400,
          ApiErrorCode.VALIDATION_FAILED,
          'You belong to several businesses: pass businessId',
        );
      }
      businessId = memberships[0]?.businessId;
    }

    const context = await this.requireMember(user, businessId as string, permission);
    this.assertSide(context.business, side);
    return context;
  }

  /** Buyers cannot use supplier-only operations and vice versa. */
  assertSide(business: Pick<Business, 'type'>, side: 'BUYER' | 'SUPPLIER'): void {
    if (business.type !== side && business.type !== 'BOTH') {
      throw new ApiException(
        403,
        ApiErrorCode.FORBIDDEN,
        `This operation is only available to ${side.toLowerCase()} businesses`,
      );
    }
  }

  /**
   * Serialises membership/verification changes of one business (row lock held until the
   * transaction ends), so "last owner" and state-transition checks cannot race.
   */
  async lock(tx: Prisma.TransactionClient, businessId: string): Promise<void> {
    await tx.$queryRaw`SELECT "id" FROM "businesses" WHERE "id" = ${businessId}::uuid FOR UPDATE`;
  }
}
