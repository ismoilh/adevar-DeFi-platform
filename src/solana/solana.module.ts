import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SolanaService } from './solana.service';
import { SolanaController } from './solana.controller';
import { TokenService } from './token.service';
import { WalletService } from './wallet.service';

@Module({
  imports: [ConfigModule],
  providers: [SolanaService, TokenService, WalletService],
  controllers: [SolanaController],
  exports: [SolanaService, TokenService, WalletService],
})
export class SolanaModule {}
