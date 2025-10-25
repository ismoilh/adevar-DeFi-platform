import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Connection, PublicKey, ParsedAccountData } from '@solana/web3.js';
import { getAccount, getMint } from '@solana/spl-token';
import { SecurityLoggerService } from '../common/security/security-logger.service';
import { ValidationService } from '../common/validation/validation.service';

export interface TokenAccount {
  address: string;
  mint: string;
  owner: string;
  amount: string;
  decimals: number;
  uiAmount: number;
  isNative: boolean;
}

export interface TokenInfo {
  mint: string;
  decimals: number;
  supply: string;
  isInitialized: boolean;
  freezeAuthority?: string;
  mintAuthority?: string;
}

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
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

  async getTokenAccountsByOwner(ownerAddress: string): Promise<TokenAccount[]> {
    // Validate wallet address
    const walletValidation = this.validationService.validateWalletAddress(ownerAddress);
    if (!walletValidation.isValid) {
      throw new BadRequestException(walletValidation.errors.join(', '));
    }

    try {
      const ownerPublicKey = new PublicKey(ownerAddress);
      const tokenAccounts = await this.connection.getParsedTokenAccountsByOwner(ownerPublicKey, {
        programId: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
      });

      return tokenAccounts.value.map((account) => {
        const parsedData = account.account.data as ParsedAccountData;
        const tokenAccountData = parsedData.parsed.info;

        return {
          address: account.pubkey.toBase58(),
          mint: tokenAccountData.mint,
          owner: tokenAccountData.owner,
          amount: tokenAccountData.tokenAmount.amount,
          decimals: tokenAccountData.tokenAmount.decimals,
          uiAmount: tokenAccountData.tokenAmount.uiAmount,
          isNative: tokenAccountData.tokenAmount.uiAmount === null,
        };
      });
    } catch (error) {
      this.logger.error(`Failed to get token accounts for ${ownerAddress}:`, error);
      throw new BadRequestException('Failed to fetch token accounts');
    }
  }

  async getTokenInfo(mintAddress: string): Promise<TokenInfo> {
    // Validate mint address
    const walletValidation = this.validationService.validateWalletAddress(mintAddress);
    if (!walletValidation.isValid) {
      throw new BadRequestException(walletValidation.errors.join(', '));
    }

    try {
      const mintPublicKey = new PublicKey(mintAddress);
      const mintInfo = await getMint(this.connection, mintPublicKey);

      return {
        mint: mintAddress,
        decimals: mintInfo.decimals,
        supply: mintInfo.supply.toString(),
        isInitialized: mintInfo.isInitialized,
        freezeAuthority: mintInfo.freezeAuthority?.toBase58(),
        mintAuthority: mintInfo.mintAuthority?.toBase58(),
      };
    } catch (error) {
      this.logger.error(`Failed to get token info for ${mintAddress}:`, error);
      throw new BadRequestException('Invalid token mint address');
    }
  }

  async getTokenAccountBalance(accountAddress: string): Promise<{
    amount: string;
    decimals: number;
    uiAmount: number;
  }> {
    // Validate account address
    const walletValidation = this.validationService.validateWalletAddress(accountAddress);
    if (!walletValidation.isValid) {
      throw new BadRequestException(walletValidation.errors.join(', '));
    }

    try {
      const accountPublicKey = new PublicKey(accountAddress);
      const accountInfo = await getAccount(this.connection, accountPublicKey);

      return {
        amount: accountInfo.amount.toString(),
        decimals: 9, // Default decimals for SPL tokens
        uiAmount: Number(accountInfo.amount) / Math.pow(10, 9),
      };
    } catch (error) {
      this.logger.error(`Failed to get token account balance for ${accountAddress}:`, error);
      throw new BadRequestException('Invalid token account address');
    }
  }

  async getTokenPrice(mintAddress: string): Promise<number> {
    // This would typically integrate with a price API like CoinGecko or Jupiter
    // For now, we'll return a placeholder
    try {
      // In a real implementation, you would call an external API
      // const response = await this.httpService.get(`https://api.coingecko.com/api/v3/simple/token_price/solana?contract_addresses=${mintAddress}&vs_currencies=usd`);
      // return response.data[mintAddress.toLowerCase()].usd;

      // Placeholder implementation
      return Math.random() * 100; // Random price between 0-100
    } catch (error) {
      this.logger.error(`Failed to get token price for ${mintAddress}:`, error);
      return 0;
    }
  }

  async getTokenMetadata(mintAddress: string): Promise<any> {
    // This would typically integrate with Metaplex metadata
    // For now, we'll return a placeholder
    try {
      // In a real implementation, you would fetch from Metaplex metadata
      return {
        name: 'Unknown Token',
        symbol: 'UNK',
        description: 'Token metadata not available',
        image: '',
        external_url: '',
      };
    } catch (error) {
      this.logger.error(`Failed to get token metadata for ${mintAddress}:`, error);
      return null;
    }
  }

  async getPopularTokens(): Promise<
    Array<{
      mint: string;
      symbol: string;
      name: string;
      price: number;
      change24h: number;
    }>
  > {
    // This would typically fetch from a curated list or API
    // For now, we'll return some popular Solana tokens
    const popularTokens = [
      {
        mint: 'So11111111111111111111111111111111111111112', // Wrapped SOL
        symbol: 'SOL',
        name: 'Solana',
        price: 100, // Placeholder
        change24h: 5.2,
      },
      {
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
        symbol: 'USDC',
        name: 'USD Coin',
        price: 1.0,
        change24h: 0.1,
      },
      {
        mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
        symbol: 'USDT',
        name: 'Tether USD',
        price: 1.0,
        change24h: -0.1,
      },
    ];

    return popularTokens;
  }

  async searchTokens(query: string): Promise<
    Array<{
      mint: string;
      symbol: string;
      name: string;
    }>
  > {
    // This would typically search through a token database
    // For now, we'll return a simple filter
    const allTokens = await this.getPopularTokens();

    return allTokens.filter(
      (token) =>
        token.symbol.toLowerCase().includes(query.toLowerCase()) ||
        token.name.toLowerCase().includes(query.toLowerCase()),
    );
  }
}
