import { Inject, Injectable } from '@nestjs/common';
import { Redis, type RedisOptions } from 'ioredis';
import { REDIS_OPTIONS_TOKEN } from '../contracts/redis.token.js';

@Injectable()
export class RedisProvider {
  constructor(
    @Inject(REDIS_OPTIONS_TOKEN) private readonly options: RedisOptions,
  ) {}

  createClient(overrides: Partial<RedisOptions> = {}): Redis {
    return new Redis({ ...this.options, ...overrides });
  }

  getConnectionOptions(overrides: Partial<RedisOptions> = {}): RedisOptions {
    return { ...this.options, ...overrides };
  }
}
