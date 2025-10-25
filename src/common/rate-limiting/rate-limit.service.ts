import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SecurityLoggerService } from '../security/security-logger.service';

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  resetTime: number;
  retryAfter?: number;
}

@Injectable()
export class RateLimitService {
  private readonly rateLimitStore = new Map<string, { count: number; resetTime: number }>();

  constructor(
    private configService: ConfigService,
    private securityLogger: SecurityLoggerService,
  ) {}

  async checkRateLimit(
    identifier: string,
    windowMs: number = 60000,
    maxRequests: number = 100,
  ): Promise<RateLimitInfo> {
    const now = Date.now();
    const key = `rate_limit:${identifier}`;
    const stored = this.rateLimitStore.get(key);

    if (!stored || now > stored.resetTime) {
      // Reset or create new entry
      this.rateLimitStore.set(key, {
        count: 1,
        resetTime: now + windowMs,
      });

      return {
        limit: maxRequests,
        remaining: maxRequests - 1,
        resetTime: now + windowMs,
      };
    }

    if (stored.count >= maxRequests) {
      // Rate limit exceeded
      this.securityLogger.logSecurityEvent({
        eventType: 'RATE_LIMIT_EXCEEDED',
        ipAddress: identifier,
        details: {
          limit: maxRequests,
          windowMs,
          currentCount: stored.count,
        },
        timestamp: new Date(),
        severity: 'MEDIUM',
      });

      return {
        limit: maxRequests,
        remaining: 0,
        resetTime: stored.resetTime,
        retryAfter: Math.ceil((stored.resetTime - now) / 1000),
      };
    }

    // Increment counter
    stored.count++;
    this.rateLimitStore.set(key, stored);

    return {
      limit: maxRequests,
      remaining: maxRequests - stored.count,
      resetTime: stored.resetTime,
    };
  }

  async checkUserRateLimit(
    userId: string,
    ipAddress: string,
    endpoint: string,
  ): Promise<RateLimitInfo> {
    const baseLimit = this.configService.get('RATE_LIMIT_LIMIT', 100);
    const windowMs = this.configService.get('RATE_LIMIT_TTL', 60) * 1000;

    // Different limits for different endpoints
    let maxRequests = baseLimit;
    if (endpoint.includes('/auth/')) {
      maxRequests = 10; // Stricter for auth endpoints
    } else if (endpoint.includes('/trading/')) {
      maxRequests = 50; // Moderate for trading endpoints
    } else if (endpoint.includes('/defi/')) {
      maxRequests = 30; // Moderate for DeFi endpoints
    }

    const identifier = `${userId}:${ipAddress}:${endpoint}`;
    return this.checkRateLimit(identifier, windowMs, maxRequests);
  }

  async checkIpRateLimit(ipAddress: string): Promise<RateLimitInfo> {
    const baseLimit = this.configService.get('RATE_LIMIT_LIMIT', 100);
    const windowMs = this.configService.get('RATE_LIMIT_TTL', 60) * 1000;

    return this.checkRateLimit(ipAddress, windowMs, baseLimit);
  }

  // Clean up expired entries periodically
  cleanup(): void {
    const now = Date.now();
    for (const [key, value] of this.rateLimitStore.entries()) {
      if (now > value.resetTime) {
        this.rateLimitStore.delete(key);
      }
    }
  }

  // Get current rate limit status
  getRateLimitStatus(identifier: string): RateLimitInfo | null {
    const stored = this.rateLimitStore.get(identifier);
    if (!stored) {
      return null;
    }

    const now = Date.now();
    if (now > stored.resetTime) {
      this.rateLimitStore.delete(identifier);
      return null;
    }

    return {
      limit: 100, // Default limit
      remaining: Math.max(0, 100 - stored.count),
      resetTime: stored.resetTime,
    };
  }
}
