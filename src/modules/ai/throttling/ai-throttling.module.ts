import { Module } from '@nestjs/common';
import { RedisModule } from '../../../infrastructure/redis/redis.module.js';
import { RedisProvider } from '../../../infrastructure/redis/providers/redis.provider.js';
import { AI_THROTTLING_REDIS } from './contracts/ai-throttling-redis.token.js';
import { AIThrottlingService } from './services/ai-throttling.service.js';

@Module({
  imports: [RedisModule],
  providers: [
    {
      provide: AI_THROTTLING_REDIS,
      inject: [RedisProvider],
      useFactory: (redis: RedisProvider) =>
        redis.createClient({ lazyConnect: true, maxRetriesPerRequest: 1 }),
    },
    AIThrottlingService,
  ],
  exports: [AIThrottlingService],
})
export class AIThrottlingModule {}
