import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  adminAuditQuerySchema,
  adminBusinessesQuerySchema,
  adminDocumentsQuerySchema,
  adminUsersQuerySchema,
  type AdminAuditQuery,
  type AdminBusinessesQuery,
  type AdminDocumentsQuery,
  type AdminUsersQuery,
} from '@makhzan/validators';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { RequirePermissions } from '../auth/decorators/authorization.decorator.js';
import { AdminService } from './admin.service.js';

/** Staff-only, read-only views over every record. Each route needs the matching `*:read` permission. */
@ApiTags('admin')
@ApiBearerAuth('access-token')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('overview')
  @RequirePermissions('user:read', 'business:read', 'document:read')
  @ApiOperation({ summary: 'Counts and latest records for the admin dashboard' })
  overview() {
    return this.admin.overview();
  }

  @Get('users')
  @RequirePermissions('user:read')
  @ApiOperation({ summary: 'All users (paginated, searchable)' })
  users(@Query(new ZodValidationPipe(adminUsersQuerySchema)) query: AdminUsersQuery) {
    return this.admin.users(query);
  }

  @Get('businesses')
  @RequirePermissions('business:read')
  @ApiOperation({ summary: 'All businesses (paginated, searchable)' })
  businesses(
    @Query(new ZodValidationPipe(adminBusinessesQuerySchema)) query: AdminBusinessesQuery,
  ) {
    return this.admin.businesses(query);
  }

  @Get('documents')
  @RequirePermissions('document:read')
  @ApiOperation({ summary: 'All business documents (paginated, searchable)' })
  documents(@Query(new ZodValidationPipe(adminDocumentsQuerySchema)) query: AdminDocumentsQuery) {
    return this.admin.documents(query);
  }

  @Get('audit-logs')
  @RequirePermissions('audit:read')
  @ApiOperation({ summary: 'The audit log, newest first' })
  auditLogs(@Query(new ZodValidationPipe(adminAuditQuerySchema)) query: AdminAuditQuery) {
    return this.admin.auditLogs(query);
  }
}
