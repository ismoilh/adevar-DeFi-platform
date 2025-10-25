import { Injectable } from '@nestjs/common';
import { SecurityLoggerService } from '../security/security-logger.service';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  sanitizedData?: any;
}

@Injectable()
export class ValidationService {
  constructor(private securityLogger: SecurityLoggerService) {}

  validateWalletAddress(address: string): ValidationResult {
    const errors: string[] = [];

    if (!address) {
      errors.push('Wallet address is required');
      return { isValid: false, errors };
    }

    // Basic Solana address validation (44 characters, base58)
    const solanaAddressRegex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
    if (!solanaAddressRegex.test(address)) {
      errors.push('Invalid Solana wallet address format');
    }

    // Check for common attack patterns
    if (this.containsSuspiciousPatterns(address)) {
      errors.push('Wallet address contains suspicious patterns');
      this.securityLogger.logSecurityEvent({
        eventType: 'SUSPICIOUS_ACTIVITY',
        ipAddress: 'internal',
        details: { type: 'suspicious_wallet_address', address },
        timestamp: new Date(),
        severity: 'HIGH',
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitizedData: address.trim(),
    };
  }

  validateAmount(amount: string | number): ValidationResult {
    const errors: string[] = [];

    if (amount === null || amount === undefined || amount === '') {
      errors.push('Amount is required');
      return { isValid: false, errors };
    }

    const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;

    if (isNaN(numAmount)) {
      errors.push('Amount must be a valid number');
      return { isValid: false, errors };
    }

    if (numAmount <= 0) {
      errors.push('Amount must be greater than zero');
    }

    if (numAmount > Number.MAX_SAFE_INTEGER) {
      errors.push('Amount exceeds maximum safe integer');
    }

    // Check for suspiciously large amounts
    if (numAmount > 1000000) {
      this.securityLogger.logSecurityEvent({
        eventType: 'SUSPICIOUS_ACTIVITY',
        ipAddress: 'internal',
        details: { type: 'large_amount_transaction', amount: numAmount },
        timestamp: new Date(),
        severity: 'MEDIUM',
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitizedData: numAmount,
    };
  }

  validateTokenSymbol(symbol: string): ValidationResult {
    const errors: string[] = [];

    if (!symbol) {
      errors.push('Token symbol is required');
      return { isValid: false, errors };
    }

    // Token symbol should be 1-10 characters, alphanumeric
    const symbolRegex = /^[A-Z0-9]{1,10}$/;
    if (!symbolRegex.test(symbol)) {
      errors.push('Token symbol must be 1-10 uppercase alphanumeric characters');
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitizedData: symbol.toUpperCase().trim(),
    };
  }

  validateTransactionType(type: string): ValidationResult {
    const validTypes = ['swap', 'add_liquidity', 'remove_liquidity', 'stake', 'unstake', 'claim'];
    const errors: string[] = [];

    if (!type) {
      errors.push('Transaction type is required');
      return { isValid: false, errors };
    }

    if (!validTypes.includes(type.toLowerCase())) {
      errors.push(`Transaction type must be one of: ${validTypes.join(', ')}`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitizedData: type.toLowerCase().trim(),
    };
  }

  sanitizeInput(input: any): any {
    if (typeof input === 'string') {
      // Remove potentially dangerous characters
      return input
        .replace(/[<>]/g, '') // Remove HTML tags
        .replace(/javascript:/gi, '') // Remove javascript: protocol
        .replace(/on\w+\s*=/gi, '') // Remove event handlers
        .trim();
    }

    if (Array.isArray(input)) {
      return input.map((item) => this.sanitizeInput(item));
    }

    if (typeof input === 'object' && input !== null) {
      const sanitized: any = {};
      for (const [key, value] of Object.entries(input)) {
        sanitized[key] = this.sanitizeInput(value);
      }
      return sanitized;
    }

    return input;
  }

  private containsSuspiciousPatterns(input: string): boolean {
    const suspiciousPatterns = [
      /script/i,
      /javascript/i,
      /vbscript/i,
      /onload/i,
      /onerror/i,
      /onclick/i,
      /<script/i,
      /eval\(/i,
      /expression\(/i,
    ];

    return suspiciousPatterns.some((pattern) => pattern.test(input));
  }

  validateEmail(email: string): ValidationResult {
    const errors: string[] = [];

    if (!email) {
      errors.push('Email is required');
      return { isValid: false, errors };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      errors.push('Invalid email format');
    }

    if (email.length > 254) {
      errors.push('Email is too long');
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitizedData: email.toLowerCase().trim(),
    };
  }

  validatePassword(password: string): ValidationResult {
    const errors: string[] = [];

    if (!password) {
      errors.push('Password is required');
      return { isValid: false, errors };
    }

    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }

    if (password.length > 128) {
      errors.push('Password is too long');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    if (!/[0-9]/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    // Check for common weak passwords
    const commonPasswords = ['password', '123456', 'qwerty', 'abc123', 'password123'];
    if (commonPasswords.some((common) => password.toLowerCase().includes(common))) {
      errors.push('Password is too common or weak');
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitizedData: password,
    };
  }
}
