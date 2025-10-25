import { Controller, Get, UseGuards, Request, Query, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { SecurityService } from './security.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Security')
@Controller('security')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SecurityController {
  constructor(private readonly securityService: SecurityService) {}

  @Get('audit')
  @ApiOperation({ summary: 'Perform security audit' })
  @ApiResponse({ status: 200, description: 'Security audit completed successfully' })
  async performSecurityAudit(@Request() req: any) {
    return this.securityService.performSecurityAudit(req.user.id);
  }

  @Get('events')
  @ApiOperation({ summary: 'Get security events' })
  @ApiResponse({ status: 200, description: 'Security events retrieved successfully' })
  @ApiQuery({
    name: 'eventType',
    required: false,
    type: String,
    description: 'Filter by event type',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of events to retrieve',
  })
  async getSecurityEvents(
    @Request() req: any,
    @Query('eventType') eventType?: string,
    @Query('limit') limit: number = 100,
  ) {
    return this.securityService.getSecurityEvents(req.user.id, eventType, limit);
  }

  @Get('metrics')
  @ApiOperation({ summary: 'Get security metrics' })
  @ApiResponse({ status: 200, description: 'Security metrics retrieved successfully' })
  async getSecurityMetrics() {
    return this.securityService.getSecurityMetrics();
  }

  @Get('report')
  @ApiOperation({ summary: 'Generate comprehensive security report' })
  @ApiResponse({ status: 200, description: 'Security report generated successfully' })
  async generateSecurityReport(@Request() req: any) {
    return this.securityService.generateSecurityReport(req.user.id);
  }

  @Get('events/:eventId')
  @ApiOperation({ summary: 'Get specific security event' })
  @ApiResponse({ status: 200, description: 'Security event retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async getSecurityEvent(@Param('eventId') eventId: string, @Request() req: any) {
    // In a real implementation, this would fetch a specific event
    return {
      id: eventId,
      eventType: 'AUTH_SUCCESS',
      userId: req.user.id,
      timestamp: new Date(),
      severity: 'LOW',
      details: { action: 'login' },
    };
  }
}
