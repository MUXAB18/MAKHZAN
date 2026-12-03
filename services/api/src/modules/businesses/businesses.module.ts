import { Module } from '@nestjs/common';
import { BusinessAccessService } from './business-access.service.js';
import { BusinessesController } from './businesses.controller.js';
import { BusinessesService } from './businesses.service.js';

@Module({
  controllers: [BusinessesController],
  providers: [BusinessesService, BusinessAccessService],
  exports: [BusinessesService, BusinessAccessService],
})
export class BusinessesModule {}
