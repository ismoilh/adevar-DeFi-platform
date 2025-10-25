import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { SolanaService } from './solana.service';
import { TokenService } from './token.service';
import { WalletService } from './wallet.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SecurityLoggerService } from '../common/security/security-logger.service';

@ApiTags('Solana')
@Controller('solana')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SolanaController {
  constructor(
    private readonly solanaService: SolanaService,
    private readonly tokenService: TokenService,
    private readonly walletService: WalletService,
    private securityLogger: SecurityLoggerService,
  ) {}

  @Get('network-info')
  @ApiOperation({ summary: 'Get Solana network information' })
  @ApiResponse({ status: 200, description: 'Network information retrieved successfully' })
  async getNetworkInfo() {
    return this.solanaService.getNetworkInfo();
  }

  @Get('account/:address')
  @ApiOperation({ summary: 'Get account information' })
  @ApiResponse({ status: 200, description: 'Account information retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid wallet address' })
  async getAccountInfo(@Param('address') address: string) {
    return this.solanaService.getAccountInfo(address);
  }

  @Get('balance/:address')
  @ApiOperation({ summary: 'Get SOL balance for an address' })
  @ApiResponse({ status: 200, description: 'Balance retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid wallet address' })
  async getBalance(@Param('address') address: string) {
    const balance = await this.solanaService.getBalance(address);
    return { address, balance };
  }

  @Post('balances')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get multiple balances' })
  @ApiResponse({ status: 200, description: 'Balances retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid addresses provided' })
  async getMultipleBalances(@Body() body: { addresses: string[] }) {
    return this.solanaService.getMultipleBalances(body.addresses);
  }

  @Get('transactions/:address')
  @ApiOperation({ summary: 'Get transaction history for an address' })
  @ApiResponse({ status: 200, description: 'Transaction history retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid wallet address' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of transactions to retrieve',
  })
  async getTransactionHistory(
    @Param('address') address: string,
    @Query('limit') limit: number = 10,
  ) {
    return this.solanaService.getTransactionHistory(address, limit);
  }

  @Post('transfer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Transfer SOL between wallets' })
  @ApiResponse({ status: 200, description: 'Transfer completed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid transfer parameters' })
  async transferSOL(
    @Body()
    body: {
      fromPrivateKey: string;
      toAddress: string;
      amount: number;
    },
    @Request() req: any,
  ) {
    // Log transfer attempt
    this.securityLogger.logTransactionAttempt(
      req.user.id,
      'SOL_TRANSFER',
      body.amount.toString(),
      'SOL',
      req.ip || 'unknown',
    );

    return this.solanaService.transferSOL(
      body.fromPrivateKey,
      body.toAddress,
      body.amount,
      req.user.id,
    );
  }

  @Get('tokens/:address')
  @ApiOperation({ summary: 'Get token accounts for an address' })
  @ApiResponse({ status: 200, description: 'Token accounts retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid wallet address' })
  async getTokenAccounts(@Param('address') address: string) {
    return this.tokenService.getTokenAccountsByOwner(address);
  }

  @Get('token/:mintAddress')
  @ApiOperation({ summary: 'Get token information' })
  @ApiResponse({ status: 200, description: 'Token information retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid mint address' })
  async getTokenInfo(@Param('mintAddress') mintAddress: string) {
    return this.tokenService.getTokenInfo(mintAddress);
  }

  @Get('token/:mintAddress/price')
  @ApiOperation({ summary: 'Get token price' })
  @ApiResponse({ status: 200, description: 'Token price retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid mint address' })
  async getTokenPrice(@Param('mintAddress') mintAddress: string) {
    const price = await this.tokenService.getTokenPrice(mintAddress);
    return { mintAddress, price };
  }

  @Get('tokens/popular')
  @ApiOperation({ summary: 'Get popular tokens' })
  @ApiResponse({ status: 200, description: 'Popular tokens retrieved successfully' })
  async getPopularTokens() {
    return this.tokenService.getPopularTokens();
  }

  @Get('tokens/search')
  @ApiOperation({ summary: 'Search tokens' })
  @ApiResponse({ status: 200, description: 'Token search results retrieved successfully' })
  @ApiQuery({ name: 'q', required: true, type: String, description: 'Search query' })
  async searchTokens(@Query('q') query: string) {
    return this.tokenService.searchTokens(query);
  }

  @Post('wallet/create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new wallet' })
  @ApiResponse({ status: 201, description: 'Wallet created successfully' })
  async createWallet() {
    return this.walletService.createWallet();
  }

  @Get('wallet/:address')
  @ApiOperation({ summary: 'Get wallet information' })
  @ApiResponse({ status: 200, description: 'Wallet information retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid wallet address' })
  async getWalletInfo(@Param('address') address: string) {
    return this.walletService.getWalletInfo(address);
  }

  @Get('wallet/:address/transactions')
  @ApiOperation({ summary: 'Get wallet transaction history' })
  @ApiResponse({ status: 200, description: 'Transaction history retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid wallet address' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of transactions to retrieve',
  })
  async getWalletTransactions(
    @Param('address') address: string,
    @Query('limit') limit: number = 10,
  ) {
    return this.walletService.getWalletTransactions(address, limit);
  }

  @Post('wallet/fund')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Fund a wallet with SOL' })
  @ApiResponse({ status: 200, description: 'Wallet funded successfully' })
  @ApiResponse({ status: 400, description: 'Invalid funding parameters' })
  async fundWallet(@Body() body: { address: string; amount: number; fromPrivateKey: string }) {
    return this.walletService.fundWallet(body.address, body.amount, body.fromPrivateKey);
  }

  @Get('network/status')
  @ApiOperation({ summary: 'Get network status' })
  @ApiResponse({ status: 200, description: 'Network status retrieved successfully' })
  async getNetworkStatus() {
    return this.walletService.getNetworkStatus();
  }
}
