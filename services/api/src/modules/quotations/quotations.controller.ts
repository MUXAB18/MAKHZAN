import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createQuotationSchema,
  idParamSchema,
  listQuotationsQuerySchema,
  respondQuotationSchema,
  tradeQuerySchema,
  type CreateQuotationInput,
  type ListQuotationsQuery,
  type RespondQuotationInput,
  type TradeQuery,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { RequireRoles } from '../auth/decorators/authorization.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { QuotationsService } from './quotations.service.js';

const idParam = () => new ZodValidationPipe(idParamSchema);
const tradeQuery = () => new ZodValidationPipe(tradeQuerySchema);

@ApiTags('quotations')
@ApiBearerAuth('access-token')
@RequireRoles('BUYER', 'SUPPLIER')
@Controller('quotations')
export class QuotationsController {
  constructor(private readonly quotations: QuotationsService) {}

  @Get()
  @ApiOperation({ summary: 'Quotations my business sent (buyer) or received (supplier)' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listQuotationsQuerySchema)) query: ListQuotationsQuery,
  ) {
    return this.quotations.list(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One quotation (either party)' })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param(idParam()) params: { id: string },
    @Query(tradeQuery()) query: TradeQuery,
  ) {
    return this.quotations.get(user, params.id, query);
  }

  @Post()
  @RequireRoles('BUYER')
  @ApiOperation({ summary: 'Request a quotation for a product' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createQuotationSchema)) body: CreateQuotationInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.quotations.create(user, body, meta);
  }

  @Post(':id/respond')
  @RequireRoles('SUPPLIER')
  @ApiOperation({ summary: 'Supplier prices a request' })
  respond(
    @CurrentUser() user: AuthenticatedUser,
    @Param(idParam()) params: { id: string },
    @Body(new ZodValidationPipe(respondQuotationSchema)) body: RespondQuotationInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.quotations.respond(user, params.id, body, meta);
  }

  @Post(':id/accept')
  @RequireRoles('BUYER')
  @ApiOperation({ summary: 'Buyer accepts a priced quotation and creates the order' })
  accept(
    @CurrentUser() user: AuthenticatedUser,
    @Param(idParam()) params: { id: string },
    @Query(tradeQuery()) query: TradeQuery,
    @Meta() meta: RequestMeta,
  ) {
    return this.quotations.accept(user, params.id, query, meta);
  }

  @Post(':id/decline')
  @ApiOperation({
    summary: 'Decline a quotation (supplier: request or offer; buyer: priced offer)',
  })
  decline(
    @CurrentUser() user: AuthenticatedUser,
    @Param(idParam()) params: { id: string },
    @Query(tradeQuery()) query: TradeQuery,
    @Meta() meta: RequestMeta,
  ) {
    return this.quotations.decline(user, params.id, query, meta);
  }

  @Post(':id/cancel')
  @RequireRoles('BUYER')
  @ApiOperation({ summary: 'Buyer withdraws their request' })
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param(idParam()) params: { id: string },
    @Query(tradeQuery()) query: TradeQuery,
    @Meta() meta: RequestMeta,
  ) {
    return this.quotations.cancel(user, params.id, query, meta);
  }
}
