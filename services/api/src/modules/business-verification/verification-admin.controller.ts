import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  idSchema,
  reviewReasonSchema,
  verificationQueueQuerySchema,
  type ReviewReasonInput,
  type VerificationQueueQuery,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { RequirePermissions } from '../auth/decorators/authorization.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { BusinessVerificationService } from './business-verification.service.js';

const idParam = new ZodValidationPipe(idSchema);
const reasonBody = new ZodValidationPipe(reviewReasonSchema);

/** Platform-wide verification: staff only, decided by permission (never by anything a client sends). */
@ApiTags('verification-admin')
@ApiBearerAuth('access-token')
@Controller('admin/verification')
export class VerificationAdminController {
  constructor(private readonly verification: BusinessVerificationService) {}

  @Get('queue')
  @RequirePermissions('business:verify')
  @ApiOperation({
    summary: 'Businesses waiting for review (default PENDING_REVIEW and UNDER_REVIEW)',
  })
  queue(@Query(new ZodValidationPipe(verificationQueueQuerySchema)) query: VerificationQueueQuery) {
    return this.verification.queue(query);
  }

  @Post('businesses/:id/start-review')
  @HttpCode(200)
  @RequirePermissions('business:verify')
  @ApiOperation({ summary: 'Pick up a submission (PENDING_REVIEW or SUSPENDED -> UNDER_REVIEW)' })
  startReview(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Meta() meta: RequestMeta,
  ) {
    return this.verification.startReview(admin, id, meta);
  }

  @Post('businesses/:id/approve')
  @HttpCode(200)
  @RequirePermissions('business:verify')
  @ApiOperation({ summary: 'Verify a business (needs an approved document, none pending)' })
  approve(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Meta() meta: RequestMeta,
  ) {
    return this.verification.approve(admin, id, meta);
  }

  @Post('businesses/:id/reject')
  @HttpCode(200)
  @RequirePermissions('business:verify')
  @ApiOperation({ summary: 'Reject a submission with a reason' })
  reject(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body(reasonBody) body: ReviewReasonInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.verification.reject(admin, id, body.reason, meta);
  }

  @Post('businesses/:id/suspend')
  @HttpCode(200)
  @RequirePermissions('business:verify')
  @ApiOperation({ summary: 'Suspend a verified business with a reason' })
  suspend(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body(reasonBody) body: ReviewReasonInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.verification.suspend(admin, id, body.reason, meta);
  }

  @Post('documents/:documentId/approve')
  @HttpCode(200)
  @RequirePermissions('document:review')
  @ApiOperation({ summary: 'Approve a pending document' })
  approveDocument(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('documentId', idParam) documentId: string,
    @Meta() meta: RequestMeta,
  ) {
    return this.verification.reviewDocument(admin, documentId, { approve: true }, meta);
  }

  @Post('documents/:documentId/reject')
  @HttpCode(200)
  @RequirePermissions('document:review')
  @ApiOperation({ summary: 'Reject a pending document with a reason' })
  rejectDocument(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('documentId', idParam) documentId: string,
    @Body(reasonBody) body: ReviewReasonInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.verification.reviewDocument(
      admin,
      documentId,
      { approve: false, reason: body.reason },
      meta,
    );
  }
}
