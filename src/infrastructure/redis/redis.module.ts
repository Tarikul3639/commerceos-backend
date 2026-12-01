import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { REDIS_OPTIONS_TOKEN } from './contracts/redis.token.js';
import { getRedisOptions } from './config/redis.config.js';
import { RedisProvider } from './providers/redis.provider.js';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: REDIS_OPTIONS_TOKEN,
      inject: [ConfigService],
      useFactory: getRedisOptions,
    },
    RedisProvider,
  ],
  exports: [RedisProvider],
})
export class RedisModule {}
