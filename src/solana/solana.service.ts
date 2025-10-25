import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Connection,
  PublicKey,
  Keypair,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import { SecurityLoggerService } from '../common/security/security-logger.service';
import { ValidationService } from '../common/validation/validation.service';

export interface SolanaAccountInfo {
  address: string;
  balance: number;
  owner: string;
  executable: boolean;
  rentEpoch?: number;
}

export interface TransactionResult {
  signature: string;
  slot: number;
  confirmationStatus: string;
  err?: any;
}

@Injectable()
export class SolanaService {
  private readonly logger = new Logger(SolanaService.name);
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

  async getAccountInfo(address: string): Promise<SolanaAccountInfo | null> {
    // Validate wallet address
    const walletValidation = this.validationService.validateWalletAddress(address);
    if (!walletValidation.isValid) {
      throw new BadRequestException(walletValidation.errors.join(', '));
    }

    try {
      const publicKey = new PublicKey(address);
      const accountInfo = await this.connection.getAccountInfo(publicKey);

      if (!accountInfo) {
        return null;
      }

      return {
        address,
        balance: accountInfo.lamports / LAMPORTS_PER_SOL,
        owner: accountInfo.owner.toBase58(),
        executable: accountInfo.executable,
        rentEpoch: accountInfo.rentEpoch,
      };
    } catch (error) {
      this.logger.error(`Failed to get account info for ${address}:`, error);
      throw new BadRequestException('Invalid wallet address or network error');
    }
  }

  async getBalance(address: string): Promise<number> {
    // Validate wallet address
    const walletValidation = this.validationService.validateWalletAddress(address);
    if (!walletValidation.isValid) {
      throw new BadRequestException(walletValidation.errors.join(', '));
    }

    try {
      const publicKey = new PublicKey(address);
      const balance = await this.connection.getBalance(publicKey);
      return balance / LAMPORTS_PER_SOL;
    } catch (error) {
      this.logger.error(`Failed to get balance for ${address}:`, error);
      throw new BadRequestException('Invalid wallet address or network error');
    }
  }

  async getMultipleBalances(addresses: string[]): Promise<{ address: string; balance: number }[]> {
    // Validate all addresses
    for (const address of addresses) {
      const walletValidation = this.validationService.validateWalletAddress(address);
      if (!walletValidation.isValid) {
        throw new BadRequestException(`Invalid address: ${address}`);
      }
    }

    try {
      const publicKeys = addresses.map((addr) => new PublicKey(addr));
      const balances = await this.connection.getMultipleAccountsInfo(publicKeys);

      return addresses.map((address, index) => ({
        address,
        balance: balances[index] ? balances[index].lamports / LAMPORTS_PER_SOL : 0,
      }));
    } catch (error) {
      this.logger.error('Failed to get multiple balances:', error);
      throw new BadRequestException('Network error while fetching balances');
    }
  }

  async transferSOL(
    fromPrivateKey: string,
    toAddress: string,
    amount: number,
    userId: string,
  ): Promise<TransactionResult> {
    // Validate inputs
    const amountValidation = this.validationService.validateAmount(amount);
    if (!amountValidation.isValid) {
      throw new BadRequestException(amountValidation.errors.join(', '));
    }

    const walletValidation = this.validationService.validateWalletAddress(toAddress);
    if (!walletValidation.isValid) {
      throw new BadRequestException(walletValidation.errors.join(', '));
    }

    try {
      // Create keypair from private key
      const fromKeypair = Keypair.fromSecretKey(new Uint8Array(JSON.parse(fromPrivateKey)));

      const toPublicKey = new PublicKey(toAddress);
      const lamports = Math.floor(amount * LAMPORTS_PER_SOL);

      // Create transaction
      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: fromKeypair.publicKey,
          toPubkey: toPublicKey,
          lamports,
        }),
      );

      // Send transaction
      const signature = await sendAndConfirmTransaction(
        this.connection,
        transaction,
        [fromKeypair],
        {
          commitment: 'confirmed',
          maxRetries: 3,
        },
      );

      const result: TransactionResult = {
        signature,
        slot: await this.connection.getSlot(),
        confirmationStatus: 'confirmed',
      };

      // Log transaction
      this.securityLogger.logTransactionResult(userId, 'SOL_TRANSFER', true, signature);

      return result;
    } catch (error) {
      this.logger.error('SOL transfer failed:', error);

      // Log failed transaction
      this.securityLogger.logTransactionResult(
        userId,
        'SOL_TRANSFER',
        false,
        undefined,
        error.message,
      );

      throw new BadRequestException(`Transfer failed: ${error.message}`);
    }
  }

  async getTransactionHistory(address: string, limit: number = 10): Promise<any[]> {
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

      return signatures;
    } catch (error) {
      this.logger.error(`Failed to get transaction history for ${address}:`, error);
      throw new BadRequestException('Failed to fetch transaction history');
    }
  }

  async getNetworkInfo(): Promise<any> {
    try {
      const [version, epochInfo, recentBlockhash] = await Promise.all([
        this.connection.getVersion(),
        this.connection.getEpochInfo(),
        this.connection.getRecentBlockhash(),
      ]);

      return {
        version,
        epochInfo,
        recentBlockhash,
        rpcUrl: this.connection.rpcEndpoint,
      };
    } catch (error) {
      this.logger.error('Failed to get network info:', error);
      throw new BadRequestException('Failed to fetch network information');
    }
  }

  async estimateTransactionFee(_transaction: Transaction): Promise<number> {
    try {
      const feeCalculator = await this.connection.getRecentBlockhash();
      return feeCalculator.feeCalculator.lamportsPerSignature * 1; // 1 signature
    } catch (error) {
      this.logger.error('Failed to estimate transaction fee:', error);
      return 5000; // Default fee in lamports
    }
  }

  async isAddressValid(address: string): Promise<boolean> {
    try {
      new PublicKey(address);
      return true;
    } catch {
      return false;
    }
  }

  getConnection(): Connection {
    return this.connection;
  }
}
