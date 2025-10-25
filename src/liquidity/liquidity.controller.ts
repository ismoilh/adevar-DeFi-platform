import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

import { LiquidityService } from '../defi/liquidity.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Liquidity')
@Controller('liquidity')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class LiquidityController {
  constructor(private readonly liquidityService: LiquidityService) {}

  @Get('pools')
  @ApiOperation({ summary: 'Get liquidity pools' })
  @ApiResponse({ status: 200, description: 'Liquidity pools retrieved successfully' })
  async getLiquidityPools() {
    return this.liquidityService.getPools();
  }

  @Get('pools/:id')
  @ApiOperation({ summary: 'Get liquidity pool by ID' })
  @ApiResponse({ status: 200, description: 'Liquidity pool retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Liquidity pool not found' })
  async getLiquidityPool(@Param('id') id: string) {
    return this.liquidityService.getPoolById(id);
  }

  @Get('pools/:id/stats')
  @ApiOperation({ summary: 'Get liquidity pool statistics' })
  @ApiResponse({ status: 200, description: 'Pool stats retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Pool not found' })
  async getLiquidityPoolStats(@Param('id') id: string) {
    return this.liquidityService.getPoolStats(id);
  }

  @Post('add')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add liquidity to a pool' })
  @ApiResponse({ status: 201, description: 'Liquidity added successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  async addLiquidity(
    @Body()
    body: {
      poolId: string;
      tokenAAmount: number;
      tokenBAmount: number;
      minTokenAAmount?: number;
      minTokenBAmount?: number;
    },
    @Request() req: any,
  ) {
    return this.liquidityService.addLiquidity(req.user.id, body);
  }

  @Post('remove')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove liquidity from a pool' })
  @ApiResponse({ status: 200, description: 'Liquidity removed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - validation failed' })
  async removeLiquidity(
    @Body()
    body: {
      poolId: string;
      lpTokens: number;
      minTokenAAmount?: number;
      minTokenBAmount?: number;
    },
    @Request() req: any,
  ) {
    return this.liquidityService.removeLiquidity(req.user.id, body);
  }

  @Get('positions')
  @ApiOperation({ summary: 'Get user liquidity positions' })
  @ApiResponse({ status: 200, description: 'Liquidity positions retrieved successfully' })
  async getLiquidityPositions(@Request() req: any) {
    return this.liquidityService.getUserPositions(req.user.id);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get liquidity statistics' })
  @ApiResponse({ status: 200, description: 'Liquidity stats retrieved successfully' })
  async getLiquidityStats() {
    return this.liquidityService.getLiquidityStats();
  }
}
