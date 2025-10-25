import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as winston from 'winston';

export interface SecurityEvent {
  eventType:
    | 'AUTH_ATTEMPT'
    | 'AUTH_SUCCESS'
    | 'AUTH_FAILURE'
    | 'RATE_LIMIT_EXCEEDED'
    | 'SUSPICIOUS_ACTIVITY'
    | 'API_ACCESS'
    | 'TRANSACTION_ATTEMPT'
    | 'TRANSACTION_SUCCESS'
    | 'TRANSACTION_FAILURE';
  userId?: string;
  ipAddress: string;
  userAgent?: string;
  details: Record<string, any>;
  timestamp: Date;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

@Injectable()
export class SecurityLoggerService {
  private readonly logger: winston.Logger;
  private readonly securityLogger: winston.Logger;

  constructor(private configService: ConfigService) {
    this.logger = winston.createLogger({
      level: this.configService.get('LOG_LEVEL', 'info'),
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json(),
      ),
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(winston.format.colorize(), winston.format.simple()),
        }),
        new winston.transports.File({
          filename: 'logs/app.log',
          maxsize: 5242880, // 5MB
          maxFiles: 5,
        }),
      ],
    });

    this.securityLogger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
      transports: [
        new winston.transports.File({
          filename: 'logs/security.log',
          maxsize: 10485760, // 10MB
          maxFiles: 10,
        }),
        new winston.transports.Console({
          format: winston.format.combine(winston.format.colorize(), winston.format.simple()),
        }),
      ],
    });
  }

  logSecurityEvent(event: SecurityEvent): void {
    const logData = {
      ...event,
      service: 'adevar-defi-platform',
      environment: this.configService.get('NODE_ENV', 'development'),
    };

    this.securityLogger.log('info', 'Security Event', logData);

    // Alert on critical events
    if (event.severity === 'CRITICAL') {
      this.logger.error('CRITICAL SECURITY EVENT', logData);
    }
  }

  logApiAccess(
    userId: string,
    endpoint: string,
    method: string,
    ipAddress: string,
    userAgent: string,
  ): void {
    this.logSecurityEvent({
      eventType: 'API_ACCESS',
      userId,
      ipAddress,
      userAgent,
      details: { endpoint, method },
      timestamp: new Date(),
      severity: 'LOW',
    });
  }

  logAuthAttempt(
    email: string,
    success: boolean,
    ipAddress: string,
    userAgent: string,
    reason?: string,
  ): void {
    this.logSecurityEvent({
      eventType: success ? 'AUTH_SUCCESS' : 'AUTH_FAILURE',
      ipAddress,
      userAgent,
      details: { email, reason },
      timestamp: new Date(),
      severity: success ? 'LOW' : 'MEDIUM',
    });
  }

  logSuspiciousActivity(
    description: string,
    ipAddress: string,
    userId?: string,
    details?: Record<string, any>,
  ): void {
    this.logSecurityEvent({
      eventType: 'SUSPICIOUS_ACTIVITY',
      userId,
      ipAddress,
      details: { description, ...details },
      timestamp: new Date(),
      severity: 'HIGH',
    });
  }

  logTransactionAttempt(
    userId: string,
    transactionType: string,
    amount: string,
    token: string,
    ipAddress: string,
  ): void {
    this.logSecurityEvent({
      eventType: 'TRANSACTION_ATTEMPT',
      userId,
      ipAddress,
      details: { transactionType, amount, token },
      timestamp: new Date(),
      severity: 'MEDIUM',
    });
  }

  logTransactionResult(
    userId: string,
    transactionType: string,
    success: boolean,
    txHash?: string,
    error?: string,
  ): void {
    this.logSecurityEvent({
      eventType: success ? 'TRANSACTION_SUCCESS' : 'TRANSACTION_FAILURE',
      userId,
      ipAddress: 'internal', // Internal logging
      details: { transactionType, txHash, error },
      timestamp: new Date(),
      severity: success ? 'LOW' : 'HIGH',
    });
  }

  getLogger(): winston.Logger {
    return this.logger;
  }
}
