import type { ConfigService } from '@nestjs/config';
import type { RedisOptions } from 'ioredis';

export const getRedisOptions = (config: ConfigService): RedisOptions => ({
  host: config.get<string>('REDIS_HOST', '127.0.0.1'),
  port: config.get<number>('REDIS_PORT', 6379),
  password: config.get<string>('REDIS_PASSWORD') || undefined,
  db: config.get<number>('REDIS_DB', 0),
});
