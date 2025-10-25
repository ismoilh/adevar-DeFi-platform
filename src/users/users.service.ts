import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  private users: User[] = [];

  async create(createUserDto: CreateUserDto): Promise<User> {
    // Check if user already exists
    const existingUser = this.users.find((user) => user.email === createUserDto.email);
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const user: User = {
      id: uuidv4(),
      email: createUserDto.email,
      password: createUserDto.password,
      walletAddress: createUserDto.walletAddress,
      isVerified: false,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      profile: createUserDto.profile,
      preferences: {
        theme: 'light',
        notifications: true,
        language: 'en',
      },
    };

    this.users.push(user);
    return user;
  }

  async findAll(): Promise<User[]> {
    return this.users.map((user) => this.sanitizeUser(user));
  }

  async findById(id: string): Promise<User | null> {
    const user = this.users.find((user) => user.id === id);
    return user || null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = this.users.find((user) => user.email === email);
    return user || null;
  }

  async findByWalletAddress(walletAddress: string): Promise<User | null> {
    const user = this.users.find((user) => user.walletAddress === walletAddress);
    return user || null;
  }

  async update(id: string, updateData: Partial<User>): Promise<User> {
    const userIndex = this.users.findIndex((user) => user.id === id);
    if (userIndex === -1) {
      throw new NotFoundException('User not found');
    }

    this.users[userIndex] = {
      ...this.users[userIndex],
      ...updateData,
      updatedAt: new Date(),
    };

    return this.sanitizeUser(this.users[userIndex]);
  }

  async updateLastLogin(id: string): Promise<void> {
    const userIndex = this.users.findIndex((user) => user.id === id);
    if (userIndex !== -1) {
      this.users[userIndex].lastLoginAt = new Date();
      this.users[userIndex].updatedAt = new Date();
    }
  }

  async updatePassword(id: string, hashedPassword: string): Promise<void> {
    const userIndex = this.users.findIndex((user) => user.id === id);
    if (userIndex === -1) {
      throw new NotFoundException('User not found');
    }

    this.users[userIndex].password = hashedPassword;
    this.users[userIndex].updatedAt = new Date();
  }

  async updateWalletAddress(id: string, walletAddress: string): Promise<User> {
    // Check if wallet address is already in use
    const existingUser = this.users.find(
      (user) => user.walletAddress === walletAddress && user.id !== id,
    );
    if (existingUser) {
      throw new ConflictException('Wallet address is already in use');
    }

    return this.update(id, { walletAddress });
  }

  async verifyUser(id: string): Promise<User> {
    return this.update(id, { isVerified: true });
  }

  async deactivateUser(id: string): Promise<User> {
    return this.update(id, { isActive: false });
  }

  async activateUser(id: string): Promise<User> {
    return this.update(id, { isActive: true });
  }

  async delete(id: string): Promise<void> {
    const userIndex = this.users.findIndex((user) => user.id === id);
    if (userIndex === -1) {
      throw new NotFoundException('User not found');
    }

    this.users.splice(userIndex, 1);
  }

  async getUsersCount(): Promise<number> {
    return this.users.length;
  }

  async getActiveUsersCount(): Promise<number> {
    return this.users.filter((user) => user.isActive).length;
  }

  async getVerifiedUsersCount(): Promise<number> {
    return this.users.filter((user) => user.isVerified).length;
  }

  private sanitizeUser(user: User): User {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _, ...sanitizedUser } = user;
    return sanitizedUser as User;
  }
}
