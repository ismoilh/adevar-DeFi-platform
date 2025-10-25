import { Module } from '@nestjs/common';
import { DefiService } from './defi.service';
import { DefiController } from './defi.controller';
import { TradingService } from './trading.service';
import { LiquidityService } from './liquidity.service';
import { StakingService } from './staking.service';
import { SolanaModule } from '../solana/solana.module';

@Module({
  imports: [SolanaModule],
  providers: [DefiService, TradingService, LiquidityService, StakingService],
  controllers: [DefiController],
  exports: [DefiService, TradingService, LiquidityService, StakingService],
})
export class DefiModule {}
