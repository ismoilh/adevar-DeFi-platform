import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  LAMPORTS_PER_SOL,
  Transaction,
} from '@solana/web3.js';
import { SecurityLoggerService } from '../common/security/security-logger.service';
import { ValidationService } from '../common/validation/validation.service';

export interface WalletInfo {
  address: string;
  balance: number;
  isFunded: boolean;
  createdAt?: Date;
}

export interface WalletCreationResult {
  address: string;
  privateKey: string;
  mnemonic?: string;
  message: string;
}

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);
  private connection: Connection;

  constructor(
    private configService: ConfigService,
    private securityLogger: SecurityLoggerService,
    private validationService: ValidationService,
  ) {
    const rpcUrl = this.configService.get<string>(
      'SOLANA_RPC_URL',
      'https://api.mainnet-beta.solana.com',
    );
    this.connection = new Connection(rpcUrl, 'confirmed');
  }

  async createWallet(): Promise<WalletCreationResult> {
    try {
      const keypair = Keypair.generate();
      const address = keypair.publicKey.toBase58();
      const privateKey = JSON.stringify(Array.from(keypair.secretKey));

      // Log wallet creation
      this.securityLogger.logSecurityEvent({
        eventType: 'API_ACCESS',
        ipAddress: 'internal',
        details: { action: 'wallet_creation', address },
        timestamp: new Date(),
        severity: 'MEDIUM',
      });

      return {
        address,
        privateKey,
        message: 'Wallet created successfully. Keep your private key secure!',
      };
    } catch (error) {
      this.logger.error('Failed to create wallet:', error);
      throw new BadRequestException('Failed to create wallet');
    }
  }

  async getWalletInfo(address: string): Promise<WalletInfo> {
    // Validate wallet address
    const walletValidation = this.validationService.validateWalletAddress(address);
    if (!walletValidation.isValid) {
      throw new BadRequestException(walletValidation.errors.join(', '));
    }

    try {
      const publicKey = new PublicKey(address);
      const balance = await this.connection.getBalance(publicKey);
      const solBalance = balance / LAMPORTS_PER_SOL;

      return {
        address,
        balance: solBalance,
        isFunded: solBalance > 0,
      };
    } catch (error) {
      this.logger.error(`Failed to get wallet info for ${address}:`, error);
      throw new BadRequestException('Invalid wallet address or network error');
    }
  }

  async fundWallet(
    address: string,
    amount: number,
    fromPrivateKey: string,
  ): Promise<{
    signature: string;
    amount: number;
  }> {
    // Validate inputs
    const walletValidation = this.validationService.validateWalletAddress(address);
    if (!walletValidation.isValid) {
      throw new BadRequestException(walletValidation.errors.join(', '));
    }

    const amountValidation = this.validationService.validateAmount(amount);
    if (!amountValidation.isValid) {
      throw new BadRequestException(amountValidation.errors.join(', '));
    }

    try {
      const fromKeypair = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fromPrivateKey)));
      const toPublicKey = new PublicKey(address);
      const lamports = Math.floor(amount * LAMPORTS_PER_SOL);

      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: fromKeypair.publicKey,
          toPubkey: toPublicKey,
          lamports,
        }),
      );

      const signature = await this.connection.sendTransaction(transaction, [fromKeypair]);

      // Log funding transaction
      this.securityLogger.logSecurityEvent({
        eventType: 'TRANSACTION_SUCCESS',
        ipAddress: 'internal',
        details: {
          action: 'wallet_funding',
          toAddress: address,
          amount,
          signature,
        },
        timestamp: new Date(),
        severity: 'MEDIUM',
      });

      return {
        signature,
        amount,
      };
    } catch (error) {
      this.logger.error('Failed to fund wallet:', error);

      // Log failed funding
      this.securityLogger.logSecurityEvent({
        eventType: 'TRANSACTION_FAILURE',
        ipAddress: 'internal',
        details: {
          action: 'wallet_funding',
          toAddress: address,
          amount,
          error: error.message,
        },
        timestamp: new Date(),
        severity: 'HIGH',
      });

      throw new BadRequestException(`Failed to fund wallet: ${error.message}`);
    }
  }

  async validateWalletAddress(address: string): Promise<boolean> {
    try {
      new PublicKey(address);
      return true;
    } catch {
      return false;
    }
  }

  async getWalletTransactions(address: string, limit: number = 10): Promise<any[]> {
    // Validate wallet address
    const walletValidation = this.validationService.validateWalletAddress(address);
    if (!walletValidation.isValid) {
      throw new BadRequestException(walletValidation.errors.join(', '));
    }

    try {
      const publicKey = new PublicKey(address);
      const signatures = await this.connection.getSignaturesForAddress(publicKey, {
        limit,
      });

      return signatures.map((sig) => ({
        signature: sig.signature,
        slot: sig.slot,
        blockTime: sig.blockTime,
        confirmationStatus: sig.confirmationStatus,
        err: sig.err,
      }));
    } catch (error) {
      this.logger.error(`Failed to get transactions for ${address}:`, error);
      throw new BadRequestException('Failed to fetch wallet transactions');
    }
  }

  async estimateTransactionFee(_transaction: any): Promise<number> {
    try {
      const feeCalculator = await this.connection.getRecentBlockhash();
      return feeCalculator.feeCalculator.lamportsPerSignature;
    } catch (error) {
      this.logger.error('Failed to estimate transaction fee:', error);
      return 5000; // Default fee in lamports
    }
  }

  async getNetworkStatus(): Promise<{
    isOnline: boolean;
    slot: number;
    epoch: number;
    blockHeight: number;
  }> {
    try {
      const [slot, epochInfo, blockHeight] = await Promise.all([
        this.connection.getSlot(),
        this.connection.getEpochInfo(),
        this.connection.getBlockHeight(),
      ]);

      return {
        isOnline: true,
        slot,
        epoch: epochInfo.epoch,
        blockHeight,
      };
    } catch (error) {
      this.logger.error('Failed to get network status:', error);
      return {
        isOnline: false,
        slot: 0,
        epoch: 0,
        blockHeight: 0,
      };
    }
  }
}
