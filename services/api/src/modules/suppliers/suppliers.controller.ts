import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createSupplierProfileSchema,
  profileQuerySchema,
  updateSupplierProfileSchema,
  type CreateSupplierProfileInput,
  type ProfileQuery,
  type UpdateSupplierProfileInput,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { RequireRoles } from '../auth/decorators/authorization.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { SuppliersService } from './suppliers.service.js';

/** Supplier-only: callers must hold the SUPPLIER platform role AND manage a supplier business. */
@ApiTags('suppliers')
@ApiBearerAuth('access-token')
@RequireRoles('SUPPLIER')
@Controller('suppliers/profile')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Post()
  @ApiOperation({ summary: 'Create the supplier profile of a business' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createSupplierProfileSchema)) body: CreateSupplierProfileInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.suppliers.create(user, body, meta);
  }

  @Get()
  @ApiOperation({
    summary: 'The supplier profile with its business (?businessId= if you have several)',
  })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(profileQuerySchema)) query: ProfileQuery,
  ) {
    return this.suppliers.get(user, query);
  }

  @Patch()
  @ApiOperation({ summary: 'Update the supplier profile and optionally business contact details' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateSupplierProfileSchema)) body: UpdateSupplierProfileInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.suppliers.update(user, body, meta);
  }
}
