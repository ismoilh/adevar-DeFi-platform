import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { SecurityLoggerService } from '../common/security/security-logger.service';
import { ValidationService } from '../common/validation/validation.service';

export interface LiquidityPool {
  id: string;
  name: string;
  tokenA: string;
  tokenB: string;
  symbol: string;
  totalLiquidity: number;
  tokenAReserve: number;
  tokenBReserve: number;
  price: number;
  apy: number;
  fee: number;
  isActive: boolean;
  createdAt: Date;
}

export interface LiquidityPosition {
  id: string;
  userId: string;
  poolId: string;
  tokenAAmount: number;
  tokenBAmount: number;
  lpTokens: number;
  share: number;
  createdAt: Date;
  lastUpdated: Date;
}

export interface AddLiquidityRequest {
  poolId: string;
  tokenAAmount: number;
  tokenBAmount: number;
  minTokenAAmount?: number;
  minTokenBAmount?: number;
}

export interface RemoveLiquidityRequest {
  poolId: string;
  lpTokens: number;
  minTokenAAmount?: number;
  minTokenBAmount?: number;
}

@Injectable()
export class LiquidityService {
  private readonly logger = new Logger(LiquidityService.name);
  private pools: LiquidityPool[] = [];
  private positions: LiquidityPosition[] = [];

  constructor(
    private securityLogger: SecurityLoggerService,
    private validationService: ValidationService,
  ) {
    this.initializePools();
  }

  private initializePools(): void {
    this.pools = [
      {
        id: 'SOL_USDC_POOL',
        name: 'SOL/USDC Pool',
        tokenA: 'So11111111111111111111111111111111111111112',
        tokenB: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        symbol: 'SOL-USDC',
        totalLiquidity: 10000000,
        tokenAReserve: 50000, // SOL
        tokenBReserve: 5000000, // USDC
        price: 100,
        apy: 12.5,
        fee: 0.3,
        isActive: true,
        createdAt: new Date(),
      },
      {
        id: 'RAY_USDC_POOL',
        name: 'RAY/USDC Pool',
        tokenA: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
        tokenB: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        symbol: 'RAY-USDC',
        totalLiquidity: 5000000,
        tokenAReserve: 2000000, // RAY
        tokenBReserve: 4000000, // USDC
        price: 2,
        apy: 8.7,
        fee: 0.25,
        isActive: true,
        createdAt: new Date(),
      },
      {
        id: 'ORCA_USDC_POOL',
        name: 'ORCA/USDC Pool',
        tokenA: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',
        tokenB: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        symbol: 'ORCA-USDC',
        totalLiquidity: 3000000,
        tokenAReserve: 1000000, // ORCA
        tokenBReserve: 3000000, // USDC
        price: 3,
        apy: 6.2,
        fee: 0.2,
        isActive: true,
        createdAt: new Date(),
      },
    ];
  }

  async getPools(): Promise<LiquidityPool[]> {
    return this.pools.filter((pool) => pool.isActive);
  }

  async getPoolById(id: string): Promise<LiquidityPool | null> {
    return this.pools.find((pool) => pool.id === id) || null;
  }

  async addLiquidity(userId: string, request: AddLiquidityRequest): Promise<LiquidityPosition> {
    // Validate inputs
    const tokenAValidation = this.validationService.validateAmount(request.tokenAAmount);
    if (!tokenAValidation.isValid) {
      throw new BadRequestException(tokenAValidation.errors.join(', '));
    }

    const tokenBValidation = this.validationService.validateAmount(request.tokenBAmount);
    if (!tokenBValidation.isValid) {
      throw new BadRequestException(tokenBValidation.errors.join(', '));
    }

    const pool = await this.getPoolById(request.poolId);
    if (!pool) {
      throw new BadRequestException('Liquidity pool not found');
    }

    // Calculate LP tokens to mint
    const lpTokens = await this.calculateLPTokens(
      request.tokenAAmount,
      request.tokenBAmount,
      pool.tokenAReserve,
      pool.tokenBReserve,
      pool.totalLiquidity,
    );

    // Check minimum amounts if provided
    if (request.minTokenAAmount && request.tokenAAmount < request.minTokenAAmount) {
      throw new BadRequestException('Insufficient token A amount');
    }

    if (request.minTokenBAmount && request.tokenBAmount < request.minTokenBAmount) {
      throw new BadRequestException('Insufficient token B amount');
    }

    // Update pool reserves
    pool.tokenAReserve += request.tokenAAmount;
    pool.tokenBReserve += request.tokenBAmount;
    pool.totalLiquidity += lpTokens;

    // Create liquidity position
    const position: LiquidityPosition = {
      id: `pos_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      poolId: request.poolId,
      tokenAAmount: request.tokenAAmount,
      tokenBAmount: request.tokenBAmount,
      lpTokens,
      share: (lpTokens / pool.totalLiquidity) * 100,
      createdAt: new Date(),
      lastUpdated: new Date(),
    };

    this.positions.push(position);

    // Log liquidity addition
    this.securityLogger.logTransactionAttempt(
      userId,
      'ADD_LIQUIDITY',
      `${request.tokenAAmount}/${request.tokenBAmount}`,
      pool.symbol,
      'internal',
    );

    this.securityLogger.logTransactionResult(userId, 'ADD_LIQUIDITY', true, position.id);

    return position;
  }

  async removeLiquidity(
    userId: string,
    request: RemoveLiquidityRequest,
  ): Promise<{
    tokenAAmount: number;
    tokenBAmount: number;
    lpTokens: number;
  }> {
    // Validate inputs
    const lpTokensValidation = this.validationService.validateAmount(request.lpTokens);
    if (!lpTokensValidation.isValid) {
      throw new BadRequestException(lpTokensValidation.errors.join(', '));
    }

    const pool = await this.getPoolById(request.poolId);
    if (!pool) {
      throw new BadRequestException('Liquidity pool not found');
    }

    // Find user's position
    const position = this.positions.find(
      (pos) => pos.userId === userId && pos.poolId === request.poolId,
    );

    if (!position || position.lpTokens < request.lpTokens) {
      throw new BadRequestException('Insufficient LP tokens');
    }

    // Calculate amounts to return
    const tokenAAmount = (request.lpTokens / pool.totalLiquidity) * pool.tokenAReserve;
    const tokenBAmount = (request.lpTokens / pool.totalLiquidity) * pool.tokenBReserve;

    // Check minimum amounts if provided
    if (request.minTokenAAmount && tokenAAmount < request.minTokenAAmount) {
      throw new BadRequestException('Insufficient token A amount to return');
    }

    if (request.minTokenBAmount && tokenBAmount < request.minTokenBAmount) {
      throw new BadRequestException('Insufficient token B amount to return');
    }

    // Update pool reserves
    pool.tokenAReserve -= tokenAAmount;
    pool.tokenBReserve -= tokenBAmount;
    pool.totalLiquidity -= request.lpTokens;

    // Update position
    position.lpTokens -= request.lpTokens;
    position.tokenAAmount -= tokenAAmount;
    position.tokenBAmount -= tokenBAmount;
    position.share = (position.lpTokens / pool.totalLiquidity) * 100;
    position.lastUpdated = new Date();

    // Log liquidity removal
    this.securityLogger.logTransactionAttempt(
      userId,
      'REMOVE_LIQUIDITY',
      request.lpTokens.toString(),
      pool.symbol,
      'internal',
    );

    this.securityLogger.logTransactionResult(userId, 'REMOVE_LIQUIDITY', true, position.id);

    return {
      tokenAAmount,
      tokenBAmount,
      lpTokens: request.lpTokens,
    };
  }

  async getUserPositions(userId: string): Promise<LiquidityPosition[]> {
    return this.positions.filter((position) => position.userId === userId);
  }

  async getPositionById(positionId: string, userId: string): Promise<LiquidityPosition | null> {
    return this.positions.find((pos) => pos.id === positionId && pos.userId === userId) || null;
  }

  async getPoolPositions(poolId: string): Promise<LiquidityPosition[]> {
    return this.positions.filter((position) => position.poolId === poolId);
  }

  async getPoolStats(poolId: string): Promise<{
    pool: LiquidityPool;
    totalPositions: number;
    totalValue: number;
    averageAPY: number;
    volume24h: number;
  }> {
    const pool = await this.getPoolById(poolId);
    if (!pool) {
      throw new BadRequestException('Pool not found');
    }

    const poolPositions = this.positions.filter((pos) => pos.poolId === poolId);
    const totalPositions = poolPositions.length;
    const totalValue = poolPositions.reduce(
      (sum, pos) => sum + (pos.tokenAAmount * pool.price + pos.tokenBAmount),
      0,
    );
    const averageAPY = pool.apy; // Simplified - would calculate based on actual performance
    const volume24h = pool.totalLiquidity * 0.1; // Placeholder - would track actual volume

    return {
      pool,
      totalPositions,
      totalValue,
      averageAPY,
      volume24h,
    };
  }

  async calculateLPTokens(
    tokenAAmount: number,
    tokenBAmount: number,
    tokenAReserve: number,
    tokenBReserve: number,
    totalLiquidity: number,
  ): Promise<number> {
    if (totalLiquidity === 0) {
      // First liquidity provision
      return Math.sqrt(tokenAAmount * tokenBAmount);
    }

    const tokenARatio = tokenAAmount / tokenAReserve;
    const tokenBRatio = tokenBAmount / tokenBReserve;
    const ratio = Math.min(tokenARatio, tokenBRatio);

    return ratio * totalLiquidity;
  }

  async getLiquidityStats(): Promise<{
    totalPools: number;
    totalLiquidity: number;
    totalPositions: number;
    averageAPY: number;
    topPools: LiquidityPool[];
  }> {
    const activePools = this.pools.filter((pool) => pool.isActive);
    const totalLiquidity = activePools.reduce((sum, pool) => sum + pool.totalLiquidity, 0);
    const totalPositions = this.positions.length;
    const averageAPY = activePools.reduce((sum, pool) => sum + pool.apy, 0) / activePools.length;

    const topPools = activePools.sort((a, b) => b.totalLiquidity - a.totalLiquidity).slice(0, 5);

    return {
      totalPools: activePools.length,
      totalLiquidity,
      totalPositions,
      averageAPY,
      topPools,
    };
  }

  async searchPools(query: string): Promise<LiquidityPool[]> {
    const lowercaseQuery = query.toLowerCase();
    return this.pools.filter(
      (pool) =>
        pool.name.toLowerCase().includes(lowercaseQuery) ||
        pool.symbol.toLowerCase().includes(lowercaseQuery),
    );
  }
}
