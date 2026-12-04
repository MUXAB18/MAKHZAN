import { Module } from '@nestjs/common';
import { TradeModule } from '../trade/trade.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [TradeModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
