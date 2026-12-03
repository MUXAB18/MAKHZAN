import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  idSchema,
  listDocumentsQuerySchema,
  registerDocumentSchema,
  type ListDocumentsQuery,
  type RegisterDocumentInput,
} from '@makhzan/validators';
import { Meta } from '../../common/decorators/request-meta.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { BusinessVerificationService } from './business-verification.service.js';

const idParam = new ZodValidationPipe(idSchema);

/** Business-side: documents and the verification submission (owners/admins). */
@ApiTags('business-verification')
@ApiBearerAuth('access-token')
@Controller('businesses/:id')
export class BusinessVerificationController {
  constructor(private readonly verification: BusinessVerificationService) {}

  @Post('documents')
  @ApiOperation({ summary: 'Register the metadata of a business document (no file upload yet)' })
  registerDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Body(new ZodValidationPipe(registerDocumentSchema)) body: RegisterDocumentInput,
    @Meta() meta: RequestMeta,
  ) {
    return this.verification.registerDocument(user, id, body, meta);
  }

  @Get('documents')
  @ApiOperation({ summary: 'Document metadata of a business (paginated)' })
  listDocuments(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Query(new ZodValidationPipe(listDocumentsQuerySchema)) query: ListDocumentsQuery,
  ) {
    return this.verification.listDocuments(user, id, query);
  }

  @Get('verification')
  @ApiOperation({ summary: 'Verification status, rejection reason and documents' })
  state(@CurrentUser() user: AuthenticatedUser, @Param('id', idParam) id: string) {
    return this.verification.state(user, id);
  }

  @Post('verification/submit')
  @HttpCode(200)
  @ApiOperation({ summary: 'Submit the business for review (owners/admins)' })
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idParam) id: string,
    @Meta() meta: RequestMeta,
  ) {
    return this.verification.submit(user, id, meta);
  }
}
