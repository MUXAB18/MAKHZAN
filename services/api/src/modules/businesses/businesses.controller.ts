import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createBusinessSchema,
  idSchema,
  listBusinessesQuerySchema,
  updateBusinessSchema,
  type CreateBusinessInput,
  type ListBusinessesQuery,
  type UpdateBusinessInput,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { BusinessesService } from './businesses.service.js';

const idParam = new ZodValidationPipe(idSchema);

@ApiTags('businesses')
@ApiBearerAuth('access-token')
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businesses: BusinessesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a business; the caller becomes its OWNER' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createBusinessSchema)) body: CreateBusinessInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.businesses.create(user, body, meta);
  }

  @Get()
  @ApiOperation({ summary: 'Businesses the caller belongs to (paginated)' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listBusinessesQuerySchema)) query: ListBusinessesQuery,
  ) {
    return this.businesses.list(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One business (members, or staff with business:read)' })
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', idParam) id: string) {
    return this.businesses.get(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update permitted business fields (owners/admins)' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body(new ZodValidationPipe(updateBusinessSchema)) body: UpdateBusinessInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.businesses.update(user, id, body, meta);
  }
}
