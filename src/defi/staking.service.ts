import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { SecurityLoggerService } from '../common/security/security-logger.service';
import { ValidationService } from '../common/validation/validation.service';

export interface StakingPool {
  id: string;
  name: string;
  token: string;
  symbol: string;
  apy: number;
  minStakeAmount: number;
  maxStakeAmount?: number;
  lockPeriod: number; // in days
  totalStaked: number;
  totalRewards: number;
  isActive: boolean;
  createdAt: Date;
}

export interface StakingPosition {
  id: string;
  userId: string;
  poolId: string;
  amount: number;
  rewards: number;
  startDate: Date;
  endDate?: Date;
  isLocked: boolean;
  status: 'ACTIVE' | 'UNLOCKED' | 'CLAIMED';
  createdAt: Date;
  lastUpdated: Date;
}

export interface StakeRequest {
  poolId: string;
  amount: number;
  lockPeriod?: number;
}

export interface UnstakeRequest {
  positionId: string;
  amount?: number; // If not provided, unstake all
}

@Injectable()
export class StakingService {
  private readonly logger = new Logger(StakingService.name);
  private pools: StakingPool[] = [];
  private positions: StakingPosition[] = [];

  constructor(
    private securityLogger: SecurityLoggerService,
    private validationService: ValidationService,
  ) {
    this.initializePools();
  }

  private initializePools(): void {
    this.pools = [
      {
        id: 'SOL_STAKING',
        name: 'SOL Staking Pool',
        token: 'So11111111111111111111111111111111111111112',
        symbol: 'SOL',
        apy: 7.5,
        minStakeAmount: 1,
        maxStakeAmount: 1000000,
        lockPeriod: 0, // No lock period
        totalStaked: 5000000,
        totalRewards: 375000,
        isActive: true,
        createdAt: new Date(),
      },
      {
        id: 'RAY_STAKING',
        name: 'RAY Staking Pool',
        token: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
        symbol: 'RAY',
        apy: 12.3,
        minStakeAmount: 100,
        maxStakeAmount: 10000000,
        lockPeriod: 30,
        totalStaked: 2000000,
        totalRewards: 246000,
        isActive: true,
        createdAt: new Date(),
      },
      {
        id: 'ORCA_STAKING',
        name: 'ORCA Staking Pool',
        token: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',
        symbol: 'ORCA',
        apy: 15.8,
        minStakeAmount: 50,
        maxStakeAmount: 5000000,
        lockPeriod: 60,
        totalStaked: 1500000,
        totalRewards: 237000,
        isActive: true,
        createdAt: new Date(),
      },
      {
        id: 'USDC_STAKING',
        name: 'USDC Staking Pool',
        token: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        symbol: 'USDC',
        apy: 5.2,
        minStakeAmount: 1000,
        maxStakeAmount: 10000000,
        lockPeriod: 0,
        totalStaked: 10000000,
        totalRewards: 520000,
        isActive: true,
        createdAt: new Date(),
      },
    ];
  }

  async getPools(): Promise<StakingPool[]> {
    return this.pools.filter((pool) => pool.isActive);
  }

  async getPoolById(id: string): Promise<StakingPool | null> {
    return this.pools.find((pool) => pool.id === id) || null;
  }

  async stake(userId: string, request: StakeRequest): Promise<StakingPosition> {
    // Validate inputs
    const amountValidation = this.validationService.validateAmount(request.amount);
    if (!amountValidation.isValid) {
      throw new BadRequestException(amountValidation.errors.join(', '));
    }

    const pool = await this.getPoolById(request.poolId);
    if (!pool) {
      throw new BadRequestException('Staking pool not found');
    }

    if (request.amount < pool.minStakeAmount) {
      throw new BadRequestException(
        `Minimum stake amount is ${pool.minStakeAmount} ${pool.symbol}`,
      );
    }

    if (pool.maxStakeAmount && request.amount > pool.maxStakeAmount) {
      throw new BadRequestException(
        `Maximum stake amount is ${pool.maxStakeAmount} ${pool.symbol}`,
      );
    }

    const lockPeriod = request.lockPeriod || pool.lockPeriod;
    const endDate =
      lockPeriod > 0 ? new Date(Date.now() + lockPeriod * 24 * 60 * 60 * 1000) : undefined;

    const position: StakingPosition = {
      id: `stake_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      poolId: request.poolId,
      amount: request.amount,
      rewards: 0,
      startDate: new Date(),
      endDate,
      isLocked: lockPeriod > 0,
      status: 'ACTIVE',
      createdAt: new Date(),
      lastUpdated: new Date(),
    };

    this.positions.push(position);

    // Update pool total staked
    pool.totalStaked += request.amount;

    // Log staking
    this.securityLogger.logTransactionAttempt(
      userId,
      'STAKE',
      request.amount.toString(),
      pool.symbol,
      'internal',
    );

    this.securityLogger.logTransactionResult(userId, 'STAKE', true, position.id);

    return position;
  }

  async unstake(
    userId: string,
    request: UnstakeRequest,
  ): Promise<{
    amount: number;
    rewards: number;
    totalReturn: number;
  }> {
    const position = this.positions.find(
      (pos) => pos.id === request.positionId && pos.userId === userId,
    );

    if (!position) {
      throw new BadRequestException('Staking position not found');
    }

    if (position.status !== 'ACTIVE') {
      throw new BadRequestException('Position is not active');
    }

    if (position.isLocked && position.endDate && new Date() < position.endDate) {
      throw new BadRequestException('Position is still locked');
    }

    const unstakeAmount = request.amount || position.amount;
    if (unstakeAmount > position.amount) {
      throw new BadRequestException('Insufficient staked amount');
    }

    // Calculate rewards
    const pool = await this.getPoolById(position.poolId);
    if (!pool) {
      throw new BadRequestException('Staking pool not found');
    }

    const stakingDays = Math.floor(
      (Date.now() - position.startDate.getTime()) / (1000 * 60 * 60 * 24),
    );
    const dailyRewardRate = pool.apy / 365 / 100;
    const rewards = unstakeAmount * dailyRewardRate * stakingDays;

    // Update position
    position.amount -= unstakeAmount;
    position.rewards += rewards;
    position.lastUpdated = new Date();

    if (position.amount === 0) {
      position.status = 'UNLOCKED';
    }

    // Update pool
    pool.totalStaked -= unstakeAmount;
    pool.totalRewards += rewards;

    // Log unstaking
    this.securityLogger.logTransactionAttempt(
      userId,
      'UNSTAKE',
      unstakeAmount.toString(),
      pool.symbol,
      'internal',
    );

    this.securityLogger.logTransactionResult(userId, 'UNSTAKE', true, position.id);

    return {
      amount: unstakeAmount,
      rewards,
      totalReturn: unstakeAmount + rewards,
    };
  }

  async claimRewards(
    userId: string,
    positionId: string,
  ): Promise<{
    rewards: number;
    newTotalRewards: number;
  }> {
    const position = this.positions.find((pos) => pos.id === positionId && pos.userId === userId);

    if (!position) {
      throw new BadRequestException('Staking position not found');
    }

    if (position.status !== 'ACTIVE' && position.status !== 'UNLOCKED') {
      throw new BadRequestException('Position is not eligible for rewards');
    }

    const pool = await this.getPoolById(position.poolId);
    if (!pool) {
      throw new BadRequestException('Staking pool not found');
    }

    // Calculate current rewards
    const stakingDays = Math.floor(
      (Date.now() - position.lastUpdated.getTime()) / (1000 * 60 * 60 * 24),
    );
    const dailyRewardRate = pool.apy / 365 / 100;
    const newRewards = position.amount * dailyRewardRate * stakingDays;

    const totalRewards = position.rewards + newRewards;

    // Update position
    position.rewards = totalRewards;
    position.lastUpdated = new Date();

    // Log reward claim
    this.securityLogger.logTransactionAttempt(
      userId,
      'CLAIM_REWARDS',
      newRewards.toString(),
      pool.symbol,
      'internal',
    );

    this.securityLogger.logTransactionResult(userId, 'CLAIM_REWARDS', true, position.id);

    return {
      rewards: newRewards,
      newTotalRewards: totalRewards,
    };
  }

  async getUserPositions(userId: string): Promise<StakingPosition[]> {
    return this.positions.filter((position) => position.userId === userId);
  }

  async getPositionById(positionId: string, userId: string): Promise<StakingPosition | null> {
    return this.positions.find((pos) => pos.id === positionId && pos.userId === userId) || null;
  }

  async getPoolPositions(poolId: string): Promise<StakingPosition[]> {
    return this.positions.filter((position) => position.poolId === poolId);
  }

  async getStakingStats(): Promise<{
    totalPools: number;
    totalStaked: number;
    totalRewards: number;
    averageAPY: number;
    topPools: StakingPool[];
  }> {
    const activePools = this.pools.filter((pool) => pool.isActive);
    const totalStaked = activePools.reduce((sum, pool) => sum + pool.totalStaked, 0);
    const totalRewards = activePools.reduce((sum, pool) => sum + pool.totalRewards, 0);
    const averageAPY = activePools.reduce((sum, pool) => sum + pool.apy, 0) / activePools.length;

    const topPools = activePools.sort((a, b) => b.totalStaked - a.totalStaked).slice(0, 5);

    return {
      totalPools: activePools.length,
      totalStaked,
      totalRewards,
      averageAPY,
      topPools,
    };
  }

  async getUserStakingStats(userId: string): Promise<{
    totalStaked: number;
    totalRewards: number;
    activePositions: number;
    averageAPY: number;
  }> {
    const userPositions = this.positions.filter((pos) => pos.userId === userId);
    const activePositions = userPositions.filter((pos) => pos.status === 'ACTIVE');

    const totalStaked = userPositions.reduce((sum, pos) => sum + pos.amount, 0);
    const totalRewards = userPositions.reduce((sum, pos) => sum + pos.rewards, 0);

    // Calculate average APY based on user's positions
    let averageAPY = 0;
    if (activePositions.length > 0) {
      const poolAPYs = await Promise.all(
        activePositions.map(async (pos) => {
          const pool = await this.getPoolById(pos.poolId);
          return pool ? pool.apy : 0;
        }),
      );
      averageAPY = poolAPYs.reduce((sum, apy) => sum + apy, 0) / poolAPYs.length;
    }

    return {
      totalStaked,
      totalRewards,
      activePositions: activePositions.length,
      averageAPY,
    };
  }

  async searchPools(query: string): Promise<StakingPool[]> {
    const lowercaseQuery = query.toLowerCase();
    return this.pools.filter(
      (pool) =>
        pool.name.toLowerCase().includes(lowercaseQuery) ||
        pool.symbol.toLowerCase().includes(lowercaseQuery),
    );
  }
}
