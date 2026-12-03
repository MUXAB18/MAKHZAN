import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  idSchema,
  inviteMemberSchema,
  listMembersQuerySchema,
  updateMemberSchema,
  type InviteMemberInput,
  type ListMembersQuery,
  type UpdateMemberInput,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { BusinessMembersService } from './business-members.service.js';

const idParam = new ZodValidationPipe(idSchema);

@ApiTags('business-members')
@ApiBearerAuth('access-token')
@Controller('businesses/:id/members')
export class BusinessMembersController {
  constructor(private readonly members: BusinessMembersService) {}

  @Get()
  @ApiOperation({ summary: 'Members of a business (paginated)' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Query(new ZodValidationPipe(listMembersQuerySchema)) query: ListMembersQuery,
  ) {
    return this.members.list(user, id, query);
  }

  @Post('invite')
  @ApiOperation({ summary: 'Invite a registered user (owners/admins)' })
  invite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body(new ZodValidationPipe(inviteMemberSchema)) body: InviteMemberInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.members.invite(user, id, body, meta);
  }

  @Post('accept')
  @HttpCode(200)
  @ApiOperation({ summary: 'Accept your own pending invitation' })
  accept(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Meta() meta: RequestMeta,
  ) {
    return this.members.acceptInvitation(user, id, meta);
  }

  @Patch(':memberId')
  @ApiOperation({ summary: 'Change a member role or suspend/reactivate them' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Param('memberId', idParam) memberId: string,
    @Body(new ZodValidationPipe(updateMemberSchema)) body: UpdateMemberInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.members.update(user, id, memberId, body, meta);
  }

  @Delete(':memberId')
  @ApiOperation({ summary: 'Remove a member, cancel an invitation, or leave/decline yourself' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Param('memberId', idParam) memberId: string,
    @Meta() meta: RequestMeta,
  ) {
    return this.members.remove(user, id, memberId, meta);
  }
}
