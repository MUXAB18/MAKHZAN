import { Module } from '@nestjs/common';
import { TradeModule } from '../trade/trade.module.js';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';

@Module({
  imports: [TradeModule],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
