import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  adminCancelOrderSchema,
  adminOrdersQuerySchema,
  adminProductStatusSchema,
  adminProductsQuerySchema,
  adminQuotationsQuerySchema,
  announcementSchema,
  idSchema,
  setUserRoleSchema,
  setUserStatusSchema,
  type AdminCancelOrderInput,
  type AdminOrdersQuery,
  type AdminProductStatusInput,
  type AdminProductsQuery,
  type AdminQuotationsQuery,
  type AnnouncementInput,
  type SetUserRoleInput,
  type SetUserStatusInput,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { RequirePermissions } from '../auth/decorators/authorization.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { AdminOpsService } from './admin-ops.service.js';

const id = new ZodValidationPipe(idSchema);

/** Staff operations beyond read-only lists. Every route is permission-gated and audited. */
@ApiTags('admin-ops')
@ApiBearerAuth('access-token')
@Controller('admin')
export class AdminOpsController {
  constructor(private readonly ops: AdminOpsService) {}

  @Get('users/:id')
  @RequirePermissions('user:read')
  @ApiOperation({ summary: 'One user with roles, businesses and active sessions' })
  user(@Param('id', id) userId: string) {
    return this.ops.userDetail(userId);
  }

  @Post('users/:id/status')
  @HttpCode(200)
  @RequirePermissions('user:manage')
  @ApiOperation({ summary: 'Activate, suspend or disable a user (ends their sessions)' })
  setStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', id) userId: string,
    @Body(new ZodValidationPipe(setUserStatusSchema)) body: SetUserStatusInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.ops.setUserStatus(admin, userId, body, meta);
  }

  @Post('users/:id/roles')
  @HttpCode(200)
  @RequirePermissions('role:manage')
  @ApiOperation({ summary: 'Grant or revoke a role' })
  setRole(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', id) userId: string,
    @Body(new ZodValidationPipe(setUserRoleSchema)) body: SetUserRoleInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.ops.setUserRole(admin, userId, body, meta);
  }

  @Get('marketplace/overview')
  @RequirePermissions('marketplace:read')
  @ApiOperation({ summary: 'Marketplace totals: quotations, orders, value, top suppliers' })
  marketplace() {
    return this.ops.marketplaceOverview();
  }

  @Get('products')
  @RequirePermissions('marketplace:read')
  @ApiOperation({ summary: 'Every product listing, active or not' })
  products(@Query(new ZodValidationPipe(adminProductsQuerySchema)) q: AdminProductsQuery) {
    return this.ops.products(q);
  }

  @Post('products/:id/status')
  @HttpCode(200)
  @RequirePermissions('marketplace:manage')
  @ApiOperation({ summary: 'Show or hide a product (moderation)' })
  setProductStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', id) productId: string,
    @Body(new ZodValidationPipe(adminProductStatusSchema)) body: AdminProductStatusInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.ops.setProductStatus(admin, productId, body, meta);
  }

  @Get('quotations')
  @RequirePermissions('marketplace:read')
  @ApiOperation({ summary: 'Every quotation across the platform' })
  quotations(@Query(new ZodValidationPipe(adminQuotationsQuerySchema)) q: AdminQuotationsQuery) {
    return this.ops.quotations(q);
  }

  @Get('orders')
  @RequirePermissions('marketplace:read')
  @ApiOperation({ summary: 'Every order across the platform' })
  orders(@Query(new ZodValidationPipe(adminOrdersQuerySchema)) q: AdminOrdersQuery) {
    return this.ops.orders(q);
  }

  @Get('orders/:id')
  @RequirePermissions('marketplace:read')
  @ApiOperation({ summary: 'One order' })
  order(@Param('id', id) orderId: string) {
    return this.ops.order(orderId);
  }

  @Post('orders/:id/cancel')
  @HttpCode(200)
  @RequirePermissions('marketplace:manage')
  @ApiOperation({ summary: 'Cancel an order that is not yet delivered' })
  cancelOrder(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', id) orderId: string,
    @Body(new ZodValidationPipe(adminCancelOrderSchema)) body: AdminCancelOrderInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.ops.cancelOrder(admin, orderId, body, meta);
  }

  @Post('announcements')
  @HttpCode(200)
  @RequirePermissions('announcement:send')
  @ApiOperation({ summary: 'Send an in-app announcement to a group of users' })
  announce(
    @CurrentUser() admin: AuthenticatedUser,
    @Body(new ZodValidationPipe(announcementSchema)) body: AnnouncementInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.ops.announce(admin, body, meta);
  }
}
