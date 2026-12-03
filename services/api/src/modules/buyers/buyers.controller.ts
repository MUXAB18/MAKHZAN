import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createBuyerProfileSchema,
  profileQuerySchema,
  updateBuyerProfileSchema,
  type CreateBuyerProfileInput,
  type ProfileQuery,
  type UpdateBuyerProfileInput,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { RequireRoles } from '../auth/decorators/authorization.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { BuyersService } from './buyers.service.js';

/** Buyer-only: callers must hold the BUYER platform role AND manage a buyer business. */
@ApiTags('buyers')
@ApiBearerAuth('access-token')
@RequireRoles('BUYER')
@Controller('buyers/profile')
export class BuyersController {
  constructor(private readonly buyers: BuyersService) {}

  @Post()
  @ApiOperation({ summary: 'Create the buyer profile of a business' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createBuyerProfileSchema)) body: CreateBuyerProfileInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.buyers.create(user, body, meta);
  }

  @Get()
  @ApiOperation({
    summary: 'The buyer profile with its business (?businessId= if you have several)',
  })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(profileQuerySchema)) query: ProfileQuery,
  ) {
    return this.buyers.get(user, query);
  }

  @Patch()
  @ApiOperation({ summary: 'Update the buyer profile and optionally business contact details' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateBuyerProfileSchema)) body: UpdateBuyerProfileInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.buyers.update(user, body, meta);
  }
}
