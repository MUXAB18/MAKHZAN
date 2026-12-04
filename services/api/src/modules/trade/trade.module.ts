import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module.js';
import { TradeAccessService } from './trade-access.service.js';

@Module({
  imports: [BusinessesModule],
  providers: [TradeAccessService],
  exports: [TradeAccessService],
})
export class TradeModule {}
