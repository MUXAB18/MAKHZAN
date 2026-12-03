import { Injectable } from '@nestjs/common';
import type { BusinessMember, Prisma, User } from '@makhzan/database';
import {
  ApiErrorCode,
  BusinessPermission,
  CUSTOMER_ROLES,
  offsetFor,
  rolesForBusinessType,
  type BusinessMemberView,
} from '@makhzan/shared';
import type { InviteMemberInput, ListMembersQuery, UpdateMemberInput } from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { BusinessAccessService } from '../businesses/business-access.service.js';

type MemberWithUser = BusinessMember & { user: Pick<User, 'id' | 'fullName' | 'email'> };

const memberInclude = { user: { select: { id: true, fullName: true, email: true } } } as const;

const toView = (m: MemberWithUser): BusinessMemberView => ({
  id: m.id,
  userId: m.userId,
  name: m.user.fullName,
  email: m.user.email,
  role: m.role,
  membershipStatus: m.status,
  joinedAt: m.joinedAt?.toISOString() ?? null,
  invitedAt: m.createdAt.toISOString(),
});

const forbidden = (message: string) => new ApiException(403, ApiErrorCode.FORBIDDEN, message);
const notFound = () => new ApiException(404, ApiErrorCode.NOT_FOUND, 'Member not found');

/**
 * Membership rules (also documented in docs/API.md):
 *  - OWNER may invite/modify/remove anyone, but the last active OWNER can never be removed, demoted
 *    or suspended.
 *  - ADMIN may only invite MEMBERs and only modify/remove MEMBERs.
 *  - MEMBER may only read the member list.
 *  - Nobody changes their own role/status; anybody may leave (or decline an invitation).
 */
@Injectable()
export class BusinessMembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: BusinessAccessService,
    private readonly audit: AuditService,
  ) {}

  async list(
    user: AuthenticatedUser,
    businessId: string,
    query: ListMembersQuery,
  ): Promise<Paginated<BusinessMemberView>> {
    await this.access.requireMember(user, businessId, BusinessPermission.MEMBER_READ);
    const where: Prisma.BusinessMemberWhereInput = {
      businessId,
      ...(query.membershipStatus && { status: query.membershipStatus }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.businessMember.findMany({
        where,
        include: memberInclude,
        orderBy: [{ createdAt: 'asc' }],
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.businessMember.count({ where }),
    ]);
    return Paginated.of(rows.map(toView), total, query);
  }

  async invite(
    user: AuthenticatedUser,
    businessId: string,
    input: InviteMemberInput,
    meta: RequestMeta,
  ): Promise<BusinessMemberView> {
    return this.prisma.$transaction(async (tx) => {
      await this.access.lock(tx, businessId);
      const { membership } = await this.access.requireMember(
        user,
        businessId,
        BusinessPermission.MEMBER_MANAGE,
        tx,
      );
      if (membership?.role !== 'OWNER' && input.role !== 'MEMBER') {
        throw forbidden('Only an owner can invite owners or admins');
      }

      const invitee = await tx.user.findFirst({
        where: { email: input.email, deletedAt: null, status: 'ACTIVE' },
        include: { roles: { include: { role: true } } },
      });
      if (!invitee) {
        throw new ApiException(
          422,
          ApiErrorCode.UNPROCESSABLE_ENTITY,
          'No active Makhzan account exists for this email. Ask them to register first.',
        );
      }
      const customer = CUSTOMER_ROLES as readonly string[];
      if (invitee.roles.some((r) => !customer.includes(r.role.key))) {
        throw new ApiException(
          422,
          ApiErrorCode.UNPROCESSABLE_ENTITY,
          'This account cannot join a business',
        );
      }
      const existing = await tx.businessMember.findUnique({
        where: { businessId_userId: { businessId, userId: invitee.id } },
      });
      if (existing) {
        throw new ApiException(
          409,
          ApiErrorCode.ALREADY_EXISTS,
          existing.status === 'INVITED'
            ? 'This person has already been invited'
            : 'This person is already a member',
        );
      }

      const created = await tx.businessMember.create({
        data: {
          businessId,
          userId: invitee.id,
          role: input.role,
          status: 'INVITED',
          invitedById: user.id,
        },
        include: memberInclude,
      });
      await this.audit.record(
        {
          actorId: user.id,
          businessId,
          action: 'business.member_invited',
          entityType: 'BusinessMember',
          entityId: created.id,
          metadata: { invitedUserId: invitee.id, role: input.role },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return toView(created);
    });
  }

  /** The invited user accepts their own pending invitation; this also grants the platform role. */
  async acceptInvitation(
    user: AuthenticatedUser,
    businessId: string,
    meta: RequestMeta,
  ): Promise<BusinessMemberView> {
    return this.prisma.$transaction(async (tx) => {
      await this.access.lock(tx, businessId);
      const invitation = await tx.businessMember.findFirst({
        where: {
          businessId,
          userId: user.id,
          status: 'INVITED',
          business: { deletedAt: null },
        },
        include: { ...memberInclude, business: { select: { type: true } } },
      });
      if (!invitation) throw new ApiException(404, ApiErrorCode.NOT_FOUND, 'Invitation not found');

      const accepted = await tx.businessMember.update({
        where: { id: invitation.id },
        data: { status: 'ACTIVE', joinedAt: new Date() },
        include: memberInclude,
      });
      const roles = await tx.role.findMany({
        where: { key: { in: rolesForBusinessType(invitation.business.type) } },
      });
      await tx.userRole.createMany({
        data: roles.map((role) => ({ userId: user.id, roleId: role.id })),
        skipDuplicates: true,
      });
      await this.audit.record(
        {
          actorId: user.id,
          businessId,
          action: 'business.member_joined',
          entityType: 'BusinessMember',
          entityId: invitation.id,
          metadata: { role: invitation.role },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return toView(accepted);
    });
  }

  async update(
    user: AuthenticatedUser,
    businessId: string,
    memberId: string,
    input: UpdateMemberInput,
    meta: RequestMeta,
  ): Promise<BusinessMemberView> {
    return this.prisma.$transaction(async (tx) => {
      await this.access.lock(tx, businessId);
      const { membership: actor } = await this.access.requireMember(
        user,
        businessId,
        BusinessPermission.MEMBER_MANAGE,
        tx,
      );
      // The member must belong to THIS business: a foreign id is indistinguishable from a missing one.
      const target = await tx.businessMember.findFirst({
        where: { id: memberId, businessId },
        include: memberInclude,
      });
      if (!target) throw notFound();
      if (target.userId === user.id) {
        throw forbidden('You cannot change your own role or status; ask another owner');
      }
      if (target.status === 'INVITED') {
        throw new ApiException(
          409,
          ApiErrorCode.CONFLICT,
          'Pending invitations can only be cancelled',
        );
      }
      this.assertMayManage(actor?.role, target.role, input.role);

      const newRole = input.role ?? target.role;
      const newStatus = input.membershipStatus ?? target.status;
      const losesOwnership =
        target.role === 'OWNER' &&
        target.status === 'ACTIVE' &&
        (newRole !== 'OWNER' || newStatus !== 'ACTIVE');
      if (losesOwnership) await this.assertOtherActiveOwner(tx, businessId, target.id);

      const updated = await tx.businessMember.update({
        where: { id: target.id },
        data: {
          role: newRole,
          status: newStatus,
          joinedAt: target.joinedAt ?? new Date(),
        },
        include: memberInclude,
      });
      await this.audit.record(
        {
          actorId: user.id,
          businessId,
          action: 'business.member_updated',
          entityType: 'BusinessMember',
          entityId: target.id,
          metadata: {
            userId: target.userId,
            role: { from: target.role, to: newRole },
            membershipStatus: { from: target.status, to: newStatus },
          },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return toView(updated);
    });
  }

  /** Removes a member, cancels an invitation, or lets someone leave / decline. */
  async remove(
    user: AuthenticatedUser,
    businessId: string,
    memberId: string,
    meta: RequestMeta,
  ): Promise<{ message: string }> {
    await this.prisma.$transaction(async (tx) => {
      await this.access.lock(tx, businessId);
      const target = await tx.businessMember.findFirst({
        where: { id: memberId, businessId, business: { deletedAt: null } },
      });
      if (!target) throw notFound();

      const self = target.userId === user.id;
      if (!self) {
        const { membership: actor } = await this.access.requireMember(
          user,
          businessId,
          BusinessPermission.MEMBER_MANAGE,
          tx,
        );
        this.assertMayManage(actor?.role, target.role);
      }
      if (target.role === 'OWNER' && target.status === 'ACTIVE') {
        await this.assertOtherActiveOwner(tx, businessId, target.id);
      }

      await tx.businessMember.delete({ where: { id: target.id } });
      await this.audit.record(
        {
          actorId: user.id,
          businessId,
          action: self ? 'business.member_left' : 'business.member_removed',
          entityType: 'BusinessMember',
          entityId: target.id,
          metadata: { userId: target.userId, role: target.role, membershipStatus: target.status },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
    });
    return { message: 'Membership removed' };
  }

  /** OWNERs manage everyone; ADMINs only plain MEMBERs (and may not promote anyone). */
  private assertMayManage(
    actorRole: BusinessMember['role'] | undefined,
    targetRole: BusinessMember['role'],
    newRole?: BusinessMember['role'],
  ): void {
    if (actorRole === 'OWNER') return;
    if (
      actorRole === 'ADMIN' &&
      targetRole === 'MEMBER' &&
      (newRole === undefined || newRole === 'MEMBER')
    ) {
      return;
    }
    throw forbidden('You can only manage regular members; an owner must change owners and admins');
  }

  private async assertOtherActiveOwner(
    tx: Prisma.TransactionClient,
    businessId: string,
    excludingMemberId: string,
  ): Promise<void> {
    const others = await tx.businessMember.count({
      where: { businessId, role: 'OWNER', status: 'ACTIVE', id: { not: excludingMemberId } },
    });
    if (others === 0) {
      throw new ApiException(
        409,
        ApiErrorCode.CONFLICT,
        'A business must keep at least one active owner. Promote another owner first.',
      );
    }
  }
}
