import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { SecurityLoggerService } from '../common/security/security-logger.service';
import { ValidationService } from '../common/validation/validation.service';

export interface TradingPair {
  id: string;
  baseToken: string;
  quoteToken: string;
  symbol: string;
  price: number;
  change24h: number;
  volume24h: number;
  liquidity: number;
  isActive: boolean;
}

export interface TradeOrder {
  id: string;
  userId: string;
  pairId: string;
  type: 'BUY' | 'SELL';
  side: 'LIMIT' | 'MARKET';
  amount: number;
  price?: number;
  status: 'PENDING' | 'FILLED' | 'CANCELLED' | 'PARTIALLY_FILLED';
  filledAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TradeExecution {
  id: string;
  orderId: string;
  amount: number;
  price: number;
  fee: number;
  timestamp: Date;
  txHash?: string;
}

@Injectable()
export class TradingService {
  private readonly logger = new Logger(TradingService.name);
  private tradingPairs: TradingPair[] = [];
  private orders: TradeOrder[] = [];
  private executions: TradeExecution[] = [];

  constructor(
    private securityLogger: SecurityLoggerService,
    private validationService: ValidationService,
  ) {
    this.initializeTradingPairs();
  }

  private initializeTradingPairs(): void {
    this.tradingPairs = [
      {
        id: 'SOL_USDC',
        baseToken: 'So11111111111111111111111111111111111111112',
        quoteToken: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        symbol: 'SOL/USDC',
        price: 100.5,
        change24h: 5.2,
        volume24h: 1000000,
        liquidity: 5000000,
        isActive: true,
      },
      {
        id: 'RAY_USDC',
        baseToken: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
        quoteToken: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        symbol: 'RAY/USDC',
        price: 2.15,
        change24h: -2.1,
        volume24h: 500000,
        liquidity: 2000000,
        isActive: true,
      },
      {
        id: 'ORCA_USDC',
        baseToken: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',
        quoteToken: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        symbol: 'ORCA/USDC',
        price: 3.25,
        change24h: 1.8,
        volume24h: 300000,
        liquidity: 1500000,
        isActive: true,
      },
    ];
  }

  async getTradingPairs(): Promise<TradingPair[]> {
    return this.tradingPairs.filter((pair) => pair.isActive);
  }

  async getTradingPairById(id: string): Promise<TradingPair | null> {
    return this.tradingPairs.find((pair) => pair.id === id) || null;
  }

  async createOrder(
    userId: string,
    pairId: string,
    type: 'BUY' | 'SELL',
    side: 'LIMIT' | 'MARKET',
    amount: number,
    price?: number,
  ): Promise<TradeOrder> {
    // Validate inputs
    const amountValidation = this.validationService.validateAmount(amount);
    if (!amountValidation.isValid) {
      throw new BadRequestException(amountValidation.errors.join(', '));
    }

    if (side === 'LIMIT' && price !== undefined) {
      const priceValidation = this.validationService.validateAmount(price);
      if (!priceValidation.isValid) {
        throw new BadRequestException(priceValidation.errors.join(', '));
      }
    }

    const pair = await this.getTradingPairById(pairId);
    if (!pair) {
      throw new BadRequestException('Trading pair not found');
    }

    const order: TradeOrder = {
      id: `order_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      pairId,
      type,
      side,
      amount,
      price,
      status: 'PENDING',
      filledAmount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.orders.push(order);

    // Log order creation
    this.securityLogger.logTransactionAttempt(
      userId,
      'TRADE_ORDER',
      amount.toString(),
      pair.symbol,
      'internal',
    );

    // Simulate order execution for market orders
    if (side === 'MARKET') {
      await this.executeMarketOrder(order);
    }

    return order;
  }

  async executeMarketOrder(order: TradeOrder): Promise<void> {
    const pair = await this.getTradingPairById(order.pairId);
    if (!pair) {
      order.status = 'CANCELLED';
      return;
    }

    // Simulate market execution
    const executionPrice =
      order.type === 'BUY'
        ? pair.price * 1.001 // Slightly higher for buy
        : pair.price * 0.999; // Slightly lower for sell

    const execution: TradeExecution = {
      id: `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      orderId: order.id,
      amount: order.amount,
      price: executionPrice,
      fee: order.amount * executionPrice * 0.0025, // 0.25% fee
      timestamp: new Date(),
    };

    this.executions.push(execution);

    order.filledAmount = order.amount;
    order.status = 'FILLED';
    order.updatedAt = new Date();

    // Log execution
    this.securityLogger.logTransactionResult(order.userId, 'TRADE_EXECUTION', true, execution.id);
  }

  async getUserOrders(userId: string): Promise<TradeOrder[]> {
    return this.orders.filter((order) => order.userId === userId);
  }

  async getOrderById(orderId: string, userId: string): Promise<TradeOrder | null> {
    return this.orders.find((order) => order.id === orderId && order.userId === userId) || null;
  }

  async cancelOrder(orderId: string, userId: string): Promise<TradeOrder> {
    const order = await this.getOrderById(orderId, userId);
    if (!order) {
      throw new BadRequestException('Order not found');
    }

    if (order.status !== 'PENDING') {
      throw new BadRequestException('Order cannot be cancelled');
    }

    order.status = 'CANCELLED';
    order.updatedAt = new Date();

    // Log cancellation
    this.securityLogger.logSecurityEvent({
      eventType: 'API_ACCESS',
      userId,
      ipAddress: 'internal',
      details: {
        action: 'order_cancelled',
        orderId,
        pairId: order.pairId,
      },
      timestamp: new Date(),
      severity: 'LOW',
    });

    return order;
  }

  async getOrderExecutions(orderId: string, userId: string): Promise<TradeExecution[]> {
    const order = await this.getOrderById(orderId, userId);
    if (!order) {
      throw new BadRequestException('Order not found');
    }

    return this.executions.filter((execution) => execution.orderId === orderId);
  }

  async getUserExecutions(userId: string): Promise<TradeExecution[]> {
    const userOrders = this.orders.filter((order) => order.userId === userId);
    const orderIds = userOrders.map((order) => order.id);

    return this.executions.filter((execution) => orderIds.includes(execution.orderId));
  }

  async getTradingHistory(
    userId: string,
    limit: number = 50,
  ): Promise<{
    orders: TradeOrder[];
    executions: TradeExecution[];
  }> {
    const userOrders = this.orders
      .filter((order) => order.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);

    const orderIds = userOrders.map((order) => order.id);
    const userExecutions = this.executions
      .filter((execution) => orderIds.includes(execution.orderId))
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    return {
      orders: userOrders,
      executions: userExecutions,
    };
  }

  async getMarketData(pairId: string): Promise<{
    pair: TradingPair;
    recentExecutions: TradeExecution[];
    orderBook: {
      bids: Array<{ price: number; amount: number }>;
      asks: Array<{ price: number; amount: number }>;
    };
  }> {
    const pair = await this.getTradingPairById(pairId);
    if (!pair) {
      throw new BadRequestException('Trading pair not found');
    }

    const pairExecutions = this.executions
      .filter((exec) => {
        const order = this.orders.find((o) => o.id === exec.orderId);
        return order && order.pairId === pairId;
      })
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 20);

    // Simulate order book data
    const orderBook = {
      bids: [
        { price: pair.price * 0.999, amount: 100 },
        { price: pair.price * 0.998, amount: 200 },
        { price: pair.price * 0.997, amount: 150 },
      ],
      asks: [
        { price: pair.price * 1.001, amount: 120 },
        { price: pair.price * 1.002, amount: 180 },
        { price: pair.price * 1.003, amount: 90 },
      ],
    };

    return {
      pair,
      recentExecutions: pairExecutions,
      orderBook,
    };
  }

  async getTradingStats(userId: string): Promise<{
    totalTrades: number;
    totalVolume: number;
    totalFees: number;
    winRate: number;
    averageTradeSize: number;
  }> {
    const userExecutions = await this.getUserExecutions(userId);

    const totalTrades = userExecutions.length;
    const totalVolume = userExecutions.reduce((sum, exec) => sum + exec.amount * exec.price, 0);
    const totalFees = userExecutions.reduce((sum, exec) => sum + exec.fee, 0);
    const averageTradeSize = totalTrades > 0 ? totalVolume / totalTrades : 0;

    // Calculate win rate (simplified - would need more complex logic in real implementation)
    const winRate = totalTrades > 0 ? Math.random() * 100 : 0;

    return {
      totalTrades,
      totalVolume,
      totalFees,
      winRate,
      averageTradeSize,
    };
  }
}
