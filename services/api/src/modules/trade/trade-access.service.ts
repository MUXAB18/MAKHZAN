import { Injectable } from '@nestjs/common';
import { ApiErrorCode, BusinessPermission, type TradeSide } from '@makhzan/shared';
import { ApiException } from '../../common/errors/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import {
  BusinessAccessService,
  type BusinessContext,
} from '../businesses/business-access.service.js';

export interface SideContext {
  side: TradeSide;
  context: BusinessContext;
}

/**
 * Resolves "which of my businesses am I acting as" for marketplace routes. Business ids from the
 * client are never trusted: every path ends in BusinessAccessService, which checks the caller's own
 * active membership (non-members get the same 404 as a missing business).
 */
@Injectable()
export class TradeAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: BusinessAccessService,
  ) {}

  private permission(write: boolean) {
    return write ? BusinessPermission.TRADE_MANAGE : BusinessPermission.BUSINESS_READ;
  }

  /** Acting as a given side (inferred from the business, or the caller's platform role, when omitted). */
  async forSide(
    user: AuthenticatedUser,
    side: TradeSide | undefined,
    businessId: string | undefined,
    write: boolean,
  ): Promise<SideContext> {
    let resolved = side;
    if (!resolved && businessId) {
      const ctx = await this.access.requireMember(
        user,
        businessId,
        BusinessPermission.BUSINESS_READ,
      );
      resolved = ctx.business.type === 'SUPPLIER' ? 'SUPPLIER' : 'BUYER';
    }
    resolved ??= user.roles.includes('BUYER') ? 'BUYER' : 'SUPPLIER';
    const context = await this.access.resolveForSide(
      user,
      resolved,
      businessId,
      this.permission(write),
    );
    return { side: resolved, context };
  }

  /** Acting as one of the caller's businesses, whatever its side (used for items both sides can open). */
  async forAny(
    user: AuthenticatedUser,
    businessId: string | undefined,
    write: boolean,
  ): Promise<BusinessContext> {
    let id = businessId;
    if (!id) {
      const memberships = await this.prisma.businessMember.findMany({
        where: { userId: user.id, status: 'ACTIVE', business: { deletedAt: null } },
        select: { businessId: true },
        take: 2,
      });
      if (memberships.length === 0) {
        throw new ApiException(404, ApiErrorCode.NOT_FOUND, 'You have no business');
      }
      if (memberships.length > 1) {
        throw new ApiException(
          400,
          ApiErrorCode.VALIDATION_FAILED,
          'You belong to several businesses: pass businessId',
        );
      }
      id = memberships[0]?.businessId;
    }
    return this.access.requireMember(user, id as string, this.permission(write));
  }

  /** Trading actions need an administrator-verified business. */
  assertVerified(context: { business: { status: string } }): void {
    if (context.business.status !== 'VERIFIED') {
      throw new ApiException(
        403,
        ApiErrorCode.FORBIDDEN,
        'Your business must be verified before it can trade',
      );
    }
  }
}
