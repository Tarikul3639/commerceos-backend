import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../../infrastructure/database/database.module.js';
import { AIAccessController } from './controllers/ai-access.controller.js';
import { AIAccessPolicyService } from './services/ai-access-policy.service.js';
import { AIAccessResolverService } from './services/ai-access-resolver.service.js';
import { AIAccessService } from './services/ai-access.service.js';
import { AIAccessStrategy } from './strategies/ai-access.strategy.js';

@Module({
  imports: [DatabaseModule],
  controllers: [AIAccessController],
  providers: [
    AIAccessStrategy,
    AIAccessPolicyService,
    AIAccessResolverService,
    AIAccessService,
  ],
  exports: [AIAccessResolverService],
})
export class AIAccessModule {}
