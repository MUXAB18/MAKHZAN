import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  idParamSchema,
  listOrdersQuerySchema,
  tradeQuerySchema,
  updateOrderStatusSchema,
  type ListOrdersQuery,
  type TradeQuery,
  type UpdateOrderStatusInput,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { RequireRoles } from '../auth/decorators/authorization.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { OrdersService } from './orders.service.js';

@ApiTags('orders')
@ApiBearerAuth('access-token')
@RequireRoles('BUYER', 'SUPPLIER')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Orders my business placed (buyer) or received (supplier)' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listOrdersQuerySchema)) query: ListOrdersQuery,
  ) {
    return this.orders.list(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One order (either party)' })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(idParamSchema)) params: { id: string },
    @Query(new ZodValidationPipe(tradeQuerySchema)) query: TradeQuery,
  ) {
    return this.orders.get(user, params.id, query);
  }

  @Patch(':id/status')
  @RequireRoles('SUPPLIER')
  @ApiOperation({ summary: 'Supplier ships, delivers or cancels an order' })
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(idParamSchema)) params: { id: string },
    @Body(new ZodValidationPipe(updateOrderStatusSchema)) body: UpdateOrderStatusInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.orders.updateStatus(user, params.id, body, meta);
  }
}
