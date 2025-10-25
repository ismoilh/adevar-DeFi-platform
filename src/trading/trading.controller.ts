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

import { TradingService } from '../defi/trading.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Trading')
@Controller('trading')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TradingController {
  constructor(private readonly tradingService: TradingService) {}

  @Get('pairs')
  @ApiOperation({ summary: 'Get all trading pairs' })
  @ApiResponse({ status: 200, description: 'Trading pairs retrieved successfully' })
  async getTradingPairs() {
    return this.tradingService.getTradingPairs();
  }

  @Get('pairs/:id')
  @ApiOperation({ summary: 'Get trading pair by ID' })
  @ApiResponse({ status: 200, description: 'Trading pair retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Trading pair not found' })
  async getTradingPair(@Param('id') id: string) {
    return this.tradingService.getTradingPairById(id);
  }

  @Get('pairs/:id/market-data')
  @ApiOperation({ summary: 'Get market data for a trading pair' })
  @ApiResponse({ status: 200, description: 'Market data retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Trading pair not found' })
  async getMarketData(@Param('id') id: string) {
    return this.tradingService.getMarketData(id);
  }

  @Post('orders')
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

  @Get('orders')
  @ApiOperation({ summary: 'Get user trading orders' })
  @ApiResponse({ status: 200, description: 'Orders retrieved successfully' })
  async getUserOrders(@Request() req: any) {
    return this.tradingService.getUserOrders(req.user.id);
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'Get order by ID' })
  @ApiResponse({ status: 200, description: 'Order retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getOrder(@Param('id') id: string, @Request() req: any) {
    return this.tradingService.getOrderById(id, req.user.id);
  }

  @Post('orders/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a trading order' })
  @ApiResponse({ status: 200, description: 'Order cancelled successfully' })
  @ApiResponse({ status: 400, description: 'Order cannot be cancelled' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async cancelOrder(@Param('id') id: string, @Request() req: any) {
    return this.tradingService.cancelOrder(id, req.user.id);
  }

  @Get('history')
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

  @Get('stats')
  @ApiOperation({ summary: 'Get user trading statistics' })
  @ApiResponse({ status: 200, description: 'Trading stats retrieved successfully' })
  async getTradingStats(@Request() req: any) {
    return this.tradingService.getTradingStats(req.user.id);
  }
}
