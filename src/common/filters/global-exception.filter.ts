import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { SecurityLoggerService } from '../security/security-logger.service';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  constructor(private securityLogger: SecurityLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errorCode = 'INTERNAL_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        message = (exceptionResponse as any).message || exception.message;
        errorCode = (exceptionResponse as any).errorCode || 'HTTP_ERROR';
      } else {
        message = exception.message;
        errorCode = 'HTTP_ERROR';
      }
    } else if (exception instanceof Error) {
      message = exception.message;
      errorCode = 'UNKNOWN_ERROR';
    }

    // Log security-relevant errors
    if (status >= 400 && status < 500) {
      this.securityLogger.logSecurityEvent({
        eventType: 'SUSPICIOUS_ACTIVITY',
        ipAddress: request.ip || 'unknown',
        userAgent: request.get('User-Agent'),
        details: {
          error: message,
          statusCode: status,
          path: request.url,
          method: request.method,
        },
        timestamp: new Date(),
        severity: status === 401 || status === 403 ? 'HIGH' : 'MEDIUM',
      });
    }

    // Log all errors
    this.logger.error(
      `Exception caught: ${message}`,
      exception instanceof Error ? exception.stack : 'Unknown error',
    );

    const errorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      error: {
        code: errorCode,
        message: this.sanitizeErrorMessage(message, status),
      },
    };

    // Don't expose internal errors in production
    if (process.env.NODE_ENV === 'production' && status === HttpStatus.INTERNAL_SERVER_ERROR) {
      errorResponse.error.message = 'Internal server error';
    }

    response.status(status).json(errorResponse);
  }

  private sanitizeErrorMessage(message: string, status: number): string {
    // Remove sensitive information from error messages
    if (status >= 500) {
      return 'An unexpected error occurred';
    }

    // Sanitize common sensitive patterns
    return message
      .replace(/password[^,}]*/gi, '[REDACTED]')
      .replace(/token[^,}]*/gi, '[REDACTED]')
      .replace(/secret[^,}]*/gi, '[REDACTED]')
      .replace(/key[^,}]*/gi, '[REDACTED]');
  }
}
