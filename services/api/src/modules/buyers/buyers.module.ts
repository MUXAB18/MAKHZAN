import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module.js';
import { BuyersController } from './buyers.controller.js';
import { BuyersService } from './buyers.service.js';

@Module({
  imports: [BusinessesModule],
  controllers: [BuyersController],
  providers: [BuyersService],
})
export class BuyersModule {}
