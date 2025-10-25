import { Module, Global } from '@nestjs/common';
import { SecurityLoggerService } from './security/security-logger.service';
import { SecurityAuditService } from './security/security-audit.service';
import { RateLimitService } from './rate-limiting/rate-limit.service';
import { ValidationService } from './validation/validation.service';

@Global()
@Module({
  providers: [SecurityLoggerService, SecurityAuditService, RateLimitService, ValidationService],
  exports: [SecurityLoggerService, SecurityAuditService, RateLimitService, ValidationService],
})
export class CommonModule {}
