import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
// import { v4 as uuidv4 } from 'uuid';

import { UsersService } from '../users/users.service';
import { SecurityLoggerService } from '../common/security/security-logger.service';
import { ValidationService } from '../common/validation/validation.service';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { LoginDto } from './dto/login.dto';
import { User } from '../users/entities/user.entity';

export interface JwtPayload {
  sub: string;
  email: string;
  walletAddress?: string;
  iat?: number;
  exp?: number;
}

export interface AuthResult {
  access_token: string;
  user: {
    id: string;
    email: string;
    walletAddress?: string;
    isVerified: boolean;
  };
  expiresIn: number;
}

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private securityLogger: SecurityLoggerService,
    private validationService: ValidationService,
  ) {}

  async register(
    createUserDto: CreateUserDto,
    ipAddress: string,
    userAgent: string,
  ): Promise<AuthResult> {
    // Validate input
    const emailValidation = this.validationService.validateEmail(createUserDto.email);
    if (!emailValidation.isValid) {
      throw new BadRequestException(emailValidation.errors.join(', '));
    }

    const passwordValidation = this.validationService.validatePassword(createUserDto.password);
    if (!passwordValidation.isValid) {
      throw new BadRequestException(passwordValidation.errors.join(', '));
    }

    let walletValidation;
    if (createUserDto.walletAddress) {
      walletValidation = this.validationService.validateWalletAddress(createUserDto.walletAddress);
      if (!walletValidation.isValid) {
        throw new BadRequestException(walletValidation.errors.join(', '));
      }
    }

    // Check if user already exists
    const existingUser = await this.usersService.findByEmail(createUserDto.email);
    if (existingUser) {
      this.securityLogger.logAuthAttempt(
        createUserDto.email,
        false,
        ipAddress,
        userAgent,
        'User already exists',
      );
      throw new BadRequestException('User with this email already exists');
    }

    // Hash password
    const saltRounds = this.configService.get('BCRYPT_ROUNDS', 12);
    const hashedPassword = await bcrypt.hash(createUserDto.password, saltRounds);

    // Create user
    const user = await this.usersService.create({
      ...createUserDto,
      password: hashedPassword,
      email: emailValidation.sanitizedData,
      walletAddress: createUserDto.walletAddress ? walletValidation.sanitizedData : undefined,
    });

    // Generate JWT token
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      walletAddress: user.walletAddress,
    };

    const access_token = this.jwtService.sign(payload);
    const expiresIn = this.getTokenExpirationTime();

    // Log successful registration
    this.securityLogger.logAuthAttempt(user.email, true, ipAddress, userAgent);

    return {
      access_token,
      user: {
        id: user.id,
        email: user.email,
        walletAddress: user.walletAddress,
        isVerified: user.isVerified,
      },
      expiresIn,
    };
  }

  async login(loginDto: LoginDto, ipAddress: string, userAgent: string): Promise<AuthResult> {
    // Validate input
    const emailValidation = this.validationService.validateEmail(loginDto.email);
    if (!emailValidation.isValid) {
      this.securityLogger.logAuthAttempt(
        loginDto.email,
        false,
        ipAddress,
        userAgent,
        'Invalid email format',
      );
      throw new BadRequestException(emailValidation.errors.join(', '));
    }

    // Find user
    const user = await this.usersService.findByEmail(emailValidation.sanitizedData);
    if (!user) {
      this.securityLogger.logAuthAttempt(
        loginDto.email,
        false,
        ipAddress,
        userAgent,
        'User not found',
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(loginDto.password, user.password);
    if (!isPasswordValid) {
      this.securityLogger.logAuthAttempt(
        user.email,
        false,
        ipAddress,
        userAgent,
        'Invalid password',
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check if user is active
    if (!user.isActive) {
      this.securityLogger.logAuthAttempt(
        user.email,
        false,
        ipAddress,
        userAgent,
        'Account deactivated',
      );
      throw new UnauthorizedException('Account is deactivated');
    }

    // Update last login
    await this.usersService.updateLastLogin(user.id);

    // Generate JWT token
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      walletAddress: user.walletAddress,
    };

    const access_token = this.jwtService.sign(payload);
    const expiresIn = this.getTokenExpirationTime();

    // Log successful login
    this.securityLogger.logAuthAttempt(user.email, true, ipAddress, userAgent);

    return {
      access_token,
      user: {
        id: user.id,
        email: user.email,
        walletAddress: user.walletAddress,
        isVerified: user.isVerified,
      },
      expiresIn,
    };
  }

  async validateUser(email: string, password: string): Promise<User | null> {
    const user = await this.usersService.findByEmail(email);
    if (user && (await bcrypt.compare(password, user.password))) {
      return user;
    }
    return null;
  }

  async validateJwtPayload(payload: JwtPayload): Promise<User | null> {
    const user = await this.usersService.findById(payload.sub);
    if (user && user.isActive) {
      return user;
    }
    return null;
  }

  async refreshToken(userId: string): Promise<{ access_token: string; expiresIn: number }> {
    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      walletAddress: user.walletAddress,
    };

    const access_token = this.jwtService.sign(payload);
    const expiresIn = this.getTokenExpirationTime();

    return { access_token, expiresIn };
  }

  async logout(userId: string, ipAddress: string): Promise<void> {
    // In a production environment, you might want to implement token blacklisting
    // For now, we'll just log the logout event
    this.securityLogger.logSecurityEvent({
      eventType: 'AUTH_SUCCESS',
      userId,
      ipAddress,
      details: { action: 'logout' },
      timestamp: new Date(),
      severity: 'LOW',
    });
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    ipAddress: string,
  ): Promise<void> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      this.securityLogger.logSecurityEvent({
        eventType: 'AUTH_FAILURE',
        userId,
        ipAddress,
        details: { action: 'password_change', reason: 'invalid_current_password' },
        timestamp: new Date(),
        severity: 'MEDIUM',
      });
      throw new UnauthorizedException('Current password is incorrect');
    }

    // Validate new password
    const passwordValidation = this.validationService.validatePassword(newPassword);
    if (!passwordValidation.isValid) {
      throw new BadRequestException(passwordValidation.errors.join(', '));
    }

    // Hash new password
    const saltRounds = this.configService.get('BCRYPT_ROUNDS', 12);
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    await this.usersService.updatePassword(userId, hashedPassword);

    // Log password change
    this.securityLogger.logSecurityEvent({
      eventType: 'AUTH_SUCCESS',
      userId,
      ipAddress,
      details: { action: 'password_change' },
      timestamp: new Date(),
      severity: 'MEDIUM',
    });
  }

  private getTokenExpirationTime(): number {
    const expiresIn = this.configService.get('JWT_EXPIRES_IN', '24h');
    // Convert to seconds
    if (expiresIn.endsWith('h')) {
      return parseInt(expiresIn) * 3600;
    } else if (expiresIn.endsWith('d')) {
      return parseInt(expiresIn) * 86400;
    } else if (expiresIn.endsWith('m')) {
      return parseInt(expiresIn) * 60;
    }
    return 86400; // Default to 24 hours
  }
}
