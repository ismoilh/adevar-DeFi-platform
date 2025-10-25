import { Injectable, Logger } from '@nestjs/common';
import { SecurityLoggerService } from '../common/security/security-logger.service';
import { ValidationService } from '../common/validation/validation.service';

export interface DefiProtocol {
  id: string;
  name: string;
  description: string;
  tvl: number;
  apy: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  supportedTokens: string[];
  isActive: boolean;
}

export interface DefiPosition {
  id: string;
  userId: string;
  protocolId: string;
  tokenAddress: string;
  amount: number;
  value: number;
  apy: number;
  createdAt: Date;
  lastUpdated: Date;
}

export interface DefiStats {
  totalValueLocked: number;
  totalUsers: number;
  activeProtocols: number;
  averageAPY: number;
  topProtocols: DefiProtocol[];
}

@Injectable()
export class DefiService {
  private readonly logger = new Logger(DefiService.name);
  private protocols: DefiProtocol[] = [];
  private positions: DefiPosition[] = [];

  constructor(
    private securityLogger: SecurityLoggerService,
    private validationService: ValidationService,
  ) {
    this.initializeProtocols();
  }

  private initializeProtocols(): void {
    this.protocols = [
      {
        id: 'jupiter',
        name: 'Jupiter',
        description: 'Best price aggregator for Solana',
        tvl: 50000000,
        apy: 12.5,
        riskLevel: 'LOW',
        supportedTokens: ['SOL', 'USDC', 'USDT', 'RAY'],
        isActive: true,
      },
      {
        id: 'raydium',
        name: 'Raydium',
        description: 'Automated Market Maker on Solana',
        tvl: 200000000,
        apy: 8.3,
        riskLevel: 'LOW',
        supportedTokens: ['SOL', 'USDC', 'USDT', 'RAY', 'SRM'],
        isActive: true,
      },
      {
        id: 'orca',
        name: 'Orca',
        description: 'User-friendly AMM on Solana',
        tvl: 150000000,
        apy: 7.8,
        riskLevel: 'LOW',
        supportedTokens: ['SOL', 'USDC', 'USDT', 'ORCA'],
        isActive: true,
      },
      {
        id: 'serum',
        name: 'Serum',
        description: 'Decentralized exchange on Solana',
        tvl: 100000000,
        apy: 15.2,
        riskLevel: 'MEDIUM',
        supportedTokens: ['SOL', 'USDC', 'USDT', 'SRM'],
        isActive: true,
      },
      {
        id: 'mango',
        name: 'Mango Markets',
        description: 'Decentralized trading and lending',
        tvl: 80000000,
        apy: 18.5,
        riskLevel: 'HIGH',
        supportedTokens: ['SOL', 'USDC', 'USDT', 'MNGO'],
        isActive: true,
      },
    ];
  }

  async getProtocols(): Promise<DefiProtocol[]> {
    return this.protocols.filter((protocol) => protocol.isActive);
  }

  async getProtocolById(id: string): Promise<DefiProtocol | null> {
    return this.protocols.find((protocol) => protocol.id === id) || null;
  }

  async getUserPositions(userId: string): Promise<DefiPosition[]> {
    return this.positions.filter((position) => position.userId === userId);
  }

  async createPosition(
    userId: string,
    protocolId: string,
    tokenAddress: string,
    amount: number,
  ): Promise<DefiPosition> {
    // Validate inputs
    const amountValidation = this.validationService.validateAmount(amount);
    if (!amountValidation.isValid) {
      throw new Error(amountValidation.errors.join(', '));
    }

    const walletValidation = this.validationService.validateWalletAddress(tokenAddress);
    if (!walletValidation.isValid) {
      throw new Error(walletValidation.errors.join(', '));
    }

    const protocol = await this.getProtocolById(protocolId);
    if (!protocol) {
      throw new Error('Protocol not found');
    }

    const position: DefiPosition = {
      id: `pos_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      protocolId,
      tokenAddress,
      amount,
      value: amount * 100, // Placeholder value calculation
      apy: protocol.apy,
      createdAt: new Date(),
      lastUpdated: new Date(),
    };

    this.positions.push(position);

    // Log position creation
    this.securityLogger.logSecurityEvent({
      eventType: 'TRANSACTION_SUCCESS',
      userId,
      ipAddress: 'internal',
      details: {
        action: 'defi_position_created',
        protocolId,
        tokenAddress,
        amount,
      },
      timestamp: new Date(),
      severity: 'MEDIUM',
    });

    return position;
  }

  async updatePosition(
    positionId: string,
    userId: string,
    updates: Partial<DefiPosition>,
  ): Promise<DefiPosition> {
    const positionIndex = this.positions.findIndex(
      (pos) => pos.id === positionId && pos.userId === userId,
    );

    if (positionIndex === -1) {
      throw new Error('Position not found');
    }

    this.positions[positionIndex] = {
      ...this.positions[positionIndex],
      ...updates,
      lastUpdated: new Date(),
    };

    // Log position update
    this.securityLogger.logSecurityEvent({
      eventType: 'API_ACCESS',
      userId,
      ipAddress: 'internal',
      details: {
        action: 'defi_position_updated',
        positionId,
        updates,
      },
      timestamp: new Date(),
      severity: 'LOW',
    });

    return this.positions[positionIndex];
  }

  async removePosition(positionId: string, userId: string): Promise<void> {
    const positionIndex = this.positions.findIndex(
      (pos) => pos.id === positionId && pos.userId === userId,
    );

    if (positionIndex === -1) {
      throw new Error('Position not found');
    }

    const position = this.positions[positionIndex];
    this.positions.splice(positionIndex, 1);

    // Log position removal
    this.securityLogger.logSecurityEvent({
      eventType: 'API_ACCESS',
      userId,
      ipAddress: 'internal',
      details: {
        action: 'defi_position_removed',
        positionId,
        protocolId: position.protocolId,
      },
      timestamp: new Date(),
      severity: 'MEDIUM',
    });
  }

  async getDefiStats(): Promise<DefiStats> {
    const activeProtocols = this.protocols.filter((p) => p.isActive);
    const totalValueLocked = activeProtocols.reduce((sum, p) => sum + p.tvl, 0);
    const totalUsers = new Set(this.positions.map((p) => p.userId)).size;
    const averageAPY = activeProtocols.reduce((sum, p) => sum + p.apy, 0) / activeProtocols.length;

    const topProtocols = activeProtocols.sort((a, b) => b.tvl - a.tvl).slice(0, 5);

    return {
      totalValueLocked,
      totalUsers,
      activeProtocols: activeProtocols.length,
      averageAPY,
      topProtocols,
    };
  }

  async getProtocolStats(protocolId: string): Promise<{
    protocol: DefiProtocol;
    totalPositions: number;
    totalValue: number;
    averageAPY: number;
  }> {
    const protocol = await this.getProtocolById(protocolId);
    if (!protocol) {
      throw new Error('Protocol not found');
    }

    const protocolPositions = this.positions.filter((p) => p.protocolId === protocolId);
    const totalPositions = protocolPositions.length;
    const totalValue = protocolPositions.reduce((sum, p) => sum + p.value, 0);
    const averageAPY =
      protocolPositions.length > 0
        ? protocolPositions.reduce((sum, p) => sum + p.apy, 0) / protocolPositions.length
        : protocol.apy;

    return {
      protocol,
      totalPositions,
      totalValue,
      averageAPY,
    };
  }

  async searchProtocols(query: string): Promise<DefiProtocol[]> {
    const lowercaseQuery = query.toLowerCase();
    return this.protocols.filter(
      (protocol) =>
        protocol.name.toLowerCase().includes(lowercaseQuery) ||
        protocol.description.toLowerCase().includes(lowercaseQuery) ||
        protocol.supportedTokens.some((token) => token.toLowerCase().includes(lowercaseQuery)),
    );
  }

  async getProtocolsByRiskLevel(riskLevel: 'LOW' | 'MEDIUM' | 'HIGH'): Promise<DefiProtocol[]> {
    return this.protocols.filter((protocol) => protocol.riskLevel === riskLevel);
  }

  async getProtocolsByToken(tokenAddress: string): Promise<DefiProtocol[]> {
    const walletValidation = this.validationService.validateWalletAddress(tokenAddress);
    if (!walletValidation.isValid) {
      throw new Error(walletValidation.errors.join(', '));
    }

    return this.protocols.filter(
      (protocol) =>
        protocol.supportedTokens.includes(tokenAddress) ||
        protocol.supportedTokens.some((token) => token === tokenAddress),
    );
  }
}
