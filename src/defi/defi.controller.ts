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

import { DefiService } from './defi.service';
import { TradingService } from './trading.service';
import { LiquidityService } from './liquidity.service';
import { StakingService } from './staking.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SecurityLoggerService } from '../common/security/security-logger.service';

@ApiTags('DeFi')
@Controller('defi')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class DefiController {
  constructor(
    private readonly defiService: DefiService,
    private readonly tradingService: TradingService,
    private readonly liquidityService: LiquidityService,
    private readonly stakingService: StakingService,
    private securityLogger: SecurityLoggerService,
  ) {}

  // DeFi Protocols
  @Get('protocols')
  @ApiOperation({ summary: 'Get all DeFi protocols' })
  @ApiResponse({ status: 200, description: 'Protocols retrieved successfully' })
  async getProtocols() {
    return this.defiService.getProtocols();
  }

  @Get('protocols/:id')
  @ApiOperation({ summary: 'Get protocol by ID' })
  @ApiResponse({ status: 200, description: 'Protocol retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Protocol not found' })
  async getProtocol(@Param('id') id: string) {
    return this.defiService.getProtocolById(id);
  }

  @Get('protocols/:id/stats')
  @ApiOperation({ summary: 'Get protocol statistics' })
  @ApiResponse({ status: 200, description: 'Protocol stats retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Protocol not found' })
  async getProtocolStats(@Param('id') id: string) {
    return this.defiService.getProtocolStats(id);
  }

  @Get('protocols/search')
  @ApiOperation({ summary: 'Search protocols' })
  @ApiResponse({ status: 200, description: 'Search results retrieved successfully' })
  @ApiQuery({ name: 'q', required: true, type: String, description: 'Search query' })
  async searchProtocols(@Query('q') query: string) {
    return this.defiService.searchProtocols(query);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get overall DeFi statistics' })
  @ApiResponse({ status: 200, description: 'DeFi stats retrieved successfully' })
  async getDefiStats() {
    return this.defiService.getDefiStats();
  }

  // User Positions
  @Get('positions')
  @ApiOperation({ summary: 'Get user DeFi positions' })
  @ApiResponse({ status: 200, description: 'Positions retrieved successfully' })
  async getUserPositions(@Request() req: any) {
    return this.defiService.getUserPositions(req.user.id);
  }

  @Post('positions')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new DeFi position' })
  @ApiResponse({ status: 201, description: 'Position created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  async createPosition(
    @Body()
    body: {
      protocolId: string;
      tokenAddress: string;
      amount: number;
    },
    @Request() req: any,
  ) {
    return this.defiService.createPosition(
      req.user.id,
      body.protocolId,
      body.tokenAddress,
      body.amount,
    );
  }

  // Trading
  @Get('trading/pairs')
  @ApiOperation({ summary: 'Get trading pairs' })
  @ApiResponse({ status: 200, description: 'Trading pairs retrieved successfully' })
  async getTradingPairs() {
    return this.tradingService.getTradingPairs();
  }

  @Get('trading/pairs/:id')
  @ApiOperation({ summary: 'Get trading pair by ID' })
  @ApiResponse({ status: 200, description: 'Trading pair retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Trading pair not found' })
  async getTradingPair(@Param('id') id: string) {
    return this.tradingService.getTradingPairById(id);
  }

  @Get('trading/pairs/:id/market-data')
  @ApiOperation({ summary: 'Get market data for a trading pair' })
  @ApiResponse({ status: 200, description: 'Market data retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Trading pair not found' })
  async getMarketData(@Param('id') id: string) {
    return this.tradingService.getMarketData(id);
  }

  @Post('trading/orders')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a trading order' })
  @ApiResponse({ status: 201, description: 'Order created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  async createOrder(
    @Body()
    body: {
      pairId: string;
      type: 'BUY' | 'SELL';
      side: 'LIMIT' | 'MARKET';
      amount: number;
      price?: number;
    },
    @Request() req: any,
  ) {
    return this.tradingService.createOrder(
      req.user.id,
      body.pairId,
      body.type,
      body.side,
      body.amount,
      body.price,
    );
  }

  @Get('trading/orders')
  @ApiOperation({ summary: 'Get user trading orders' })
  @ApiResponse({ status: 200, description: 'Orders retrieved successfully' })
  async getUserOrders(@Request() req: any) {
    return this.tradingService.getUserOrders(req.user.id);
  }

  @Get('trading/orders/:id')
  @ApiOperation({ summary: 'Get order by ID' })
  @ApiResponse({ status: 200, description: 'Order retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getOrder(@Param('id') id: string, @Request() req: any) {
    return this.tradingService.getOrderById(id, req.user.id);
  }

  @Post('trading/orders/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a trading order' })
  @ApiResponse({ status: 200, description: 'Order cancelled successfully' })
  @ApiResponse({ status: 400, description: 'Order cannot be cancelled' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async cancelOrder(@Param('id') id: string, @Request() req: any) {
    return this.tradingService.cancelOrder(id, req.user.id);
  }

  @Get('trading/history')
  @ApiOperation({ summary: 'Get user trading history' })
  @ApiResponse({ status: 200, description: 'Trading history retrieved successfully' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of records to retrieve',
  })
  async getTradingHistory(@Request() req: any, @Query('limit') limit: number = 50) {
    return this.tradingService.getTradingHistory(req.user.id, limit);
  }

  @Get('trading/stats')
  @ApiOperation({ summary: 'Get user trading statistics' })
  @ApiResponse({ status: 200, description: 'Trading stats retrieved successfully' })
  async getTradingStats(@Request() req: any) {
    return this.tradingService.getTradingStats(req.user.id);
  }

  // Liquidity
  @Get('liquidity/pools')
  @ApiOperation({ summary: 'Get liquidity pools' })
  @ApiResponse({ status: 200, description: 'Liquidity pools retrieved successfully' })
  async getLiquidityPools() {
    return this.liquidityService.getPools();
  }

  @Get('liquidity/pools/:id')
  @ApiOperation({ summary: 'Get liquidity pool by ID' })
  @ApiResponse({ status: 200, description: 'Liquidity pool retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Liquidity pool not found' })
  async getLiquidityPool(@Param('id') id: string) {
    return this.liquidityService.getPoolById(id);
  }

  @Get('liquidity/pools/:id/stats')
  @ApiOperation({ summary: 'Get liquidity pool statistics' })
  @ApiResponse({ status: 200, description: 'Pool stats retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Pool not found' })
  async getLiquidityPoolStats(@Param('id') id: string) {
    return this.liquidityService.getPoolStats(id);
  }

  @Post('liquidity/add')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add liquidity to a pool' })
  @ApiResponse({ status: 201, description: 'Liquidity added successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  async addLiquidity(
    @Body()
    body: {
      poolId: string;
      tokenAAmount: number;
      tokenBAmount: number;
      minTokenAAmount?: number;
      minTokenBAmount?: number;
    },
    @Request() req: any,
  ) {
    return this.liquidityService.addLiquidity(req.user.id, body);
  }

  @Post('liquidity/remove')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove liquidity from a pool' })
  @ApiResponse({ status: 200, description: 'Liquidity removed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  async removeLiquidity(
    @Body()
    body: {
      poolId: string;
      lpTokens: number;
      minTokenAAmount?: number;
      minTokenBAmount?: number;
    },
    @Request() req: any,
  ) {
    return this.liquidityService.removeLiquidity(req.user.id, body);
  }

  @Get('liquidity/positions')
  @ApiOperation({ summary: 'Get user liquidity positions' })
  @ApiResponse({ status: 200, description: 'Liquidity positions retrieved successfully' })
  async getLiquidityPositions(@Request() req: any) {
    return this.liquidityService.getUserPositions(req.user.id);
  }

  @Get('liquidity/stats')
  @ApiOperation({ summary: 'Get liquidity statistics' })
  @ApiResponse({ status: 200, description: 'Liquidity stats retrieved successfully' })
  async getLiquidityStats() {
    return this.liquidityService.getLiquidityStats();
  }

  // Staking
  @Get('staking/pools')
  @ApiOperation({ summary: 'Get staking pools' })
  @ApiResponse({ status: 200, description: 'Staking pools retrieved successfully' })
  async getStakingPools() {
    return this.stakingService.getPools();
  }

  @Get('staking/pools/:id')
  @ApiOperation({ summary: 'Get staking pool by ID' })
  @ApiResponse({ status: 200, description: 'Staking pool retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Staking pool not found' })
  async getStakingPool(@Param('id') id: string) {
    return this.stakingService.getPoolById(id);
  }

  @Post('staking/stake')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Stake tokens' })
  @ApiResponse({ status: 201, description: 'Tokens staked successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  async stake(
    @Body()
    body: {
      poolId: string;
      amount: number;
      lockPeriod?: number;
    },
    @Request() req: any,
  ) {
    return this.stakingService.stake(req.user.id, body);
  }

  @Post('staking/unstake')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unstake tokens' })
  @ApiResponse({ status: 200, description: 'Tokens unstaked successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  async unstake(
    @Body()
    body: {
      positionId: string;
      amount?: number;
    },
    @Request() req: any,
  ) {
    return this.stakingService.unstake(req.user.id, body);
  }

  @Post('staking/claim')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Claim staking rewards' })
  @ApiResponse({ status: 200, description: 'Rewards claimed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  async claimRewards(@Body() body: { positionId: string }, @Request() req: any) {
    return this.stakingService.claimRewards(req.user.id, body.positionId);
  }

  @Get('staking/positions')
  @ApiOperation({ summary: 'Get user staking positions' })
  @ApiResponse({ status: 200, description: 'Staking positions retrieved successfully' })
  async getStakingPositions(@Request() req: any) {
    return this.stakingService.getUserPositions(req.user.id);
  }

  @Get('staking/stats')
  @ApiOperation({ summary: 'Get staking statistics' })
  @ApiResponse({ status: 200, description: 'Staking stats retrieved successfully' })
  async getStakingStats() {
    return this.stakingService.getStakingStats();
  }

  @Get('staking/user-stats')
  @ApiOperation({ summary: 'Get user staking statistics' })
  @ApiResponse({ status: 200, description: 'User staking stats retrieved successfully' })
  async getUserStakingStats(@Request() req: any) {
    return this.stakingService.getUserStakingStats(req.user.id);
  }
}
