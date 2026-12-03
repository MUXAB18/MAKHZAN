import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module.js';
import { BusinessVerificationController } from './business-verification.controller.js';
import { BusinessVerificationService } from './business-verification.service.js';
import { VerificationAdminController } from './verification-admin.controller.js';

@Module({
  imports: [BusinessesModule],
  controllers: [BusinessVerificationController, VerificationAdminController],
  providers: [BusinessVerificationService],
})
export class BusinessVerificationModule {}
