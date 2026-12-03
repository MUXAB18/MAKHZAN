import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module.js';
import { BusinessMembersController } from './business-members.controller.js';
import { BusinessMembersService } from './business-members.service.js';

@Module({
  imports: [BusinessesModule],
  controllers: [BusinessMembersController],
  providers: [BusinessMembersService],
})
export class BusinessMembersModule {}
