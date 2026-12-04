import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createProductSchema,
  idParamSchema,
  listProductsQuerySchema,
  tradeQuerySchema,
  updateProductSchema,
  type CreateProductInput,
  type ListProductsQuery,
  type TradeQuery,
  type UpdateProductInput,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { RequireRoles } from '../auth/decorators/authorization.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { ProductsService } from './products.service.js';

@ApiTags('products')
@ApiBearerAuth('access-token')
@RequireRoles('BUYER', 'SUPPLIER')
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'Browse the catalogue (?mine=true lists the supplier’s own listings, active or not)',
  })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listProductsQuerySchema)) query: ListProductsQuery,
  ) {
    return this.products.list(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One product with its supplier' })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(idParamSchema)) params: { id: string },
  ) {
    return this.products.get(user, params.id);
  }

  @Post()
  @RequireRoles('SUPPLIER')
  @ApiOperation({ summary: 'List a new product (verified suppliers only)' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createProductSchema)) body: CreateProductInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.products.create(user, body, meta);
  }

  @Patch(':id')
  @RequireRoles('SUPPLIER')
  @ApiOperation({ summary: 'Edit or (de)activate a product' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(idParamSchema)) params: { id: string },
    @Body(new ZodValidationPipe(updateProductSchema)) body: UpdateProductInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.products.update(user, params.id, body, meta);
  }

  @Delete(':id')
  @RequireRoles('SUPPLIER')
  @ApiOperation({ summary: 'Remove a product from the catalogue' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(idParamSchema)) params: { id: string },
    @Query(new ZodValidationPipe(tradeQuerySchema)) query: TradeQuery,
    @Meta() meta: RequestMeta,
  ) {
    return this.products.remove(user, params.id, query.businessId, meta);
  }
}
