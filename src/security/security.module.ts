import { Module } from '@nestjs/common';
import { SecurityService } from './security.service';
import { SecurityController } from './security.controller';
import { SecurityAuditService } from '../common/security/security-audit.service';
import { SecurityLoggerService } from '../common/security/security-logger.service';

@Module({
  providers: [SecurityService, SecurityAuditService, SecurityLoggerService],
  controllers: [SecurityController],
  exports: [SecurityService, SecurityAuditService, SecurityLoggerService],
})
export class SecurityModule {}
