import { Module } from '@nestjs/common';
import { TradingService } from '../defi/trading.service';
import { TradingController } from './trading.controller';

@Module({
  providers: [TradingService],
  controllers: [TradingController],
  exports: [TradingService],
})
export class TradingModule {}
