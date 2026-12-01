import {
  Inject,
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Redis } from 'ioredis';
import { AI_THROTTLING_REDIS } from '../contracts/ai-throttling-redis.token.js';
import {
  AI_THROTTLING_LIMITS,
  type AIThrottleActor,
} from '../config/ai-throttling.config.js';

const INCREMENT_WINDOW_SCRIPT = `
  local time = redis.call('TIME')
  local now = (tonumber(time[1]) * 1000) + math.floor(tonumber(time[2]) / 1000)
  local window = tonumber(ARGV[1])
  local windowId = math.floor(now / window)
  local key = KEYS[1] .. ':' .. windowId
  local count = redis.call('INCR', key)
  local ttl = window - (now % window)
  if count == 1 then
    redis.call('PEXPIRE', key, ttl)
  end
  return { count, ttl }
`;

export interface AIThrottleResult {
  readonly limit: number;
  readonly current: number;
  readonly remaining: number;
  readonly resetAfterMs: number;
}

/** Enforces fixed-window AI request limits atomically across backend instances. */
@Injectable()
export class AIThrottlingService implements OnModuleDestroy {
  constructor(
    @Inject(AI_THROTTLING_REDIS)
    private readonly redis: Redis,
  ) {}

  async consume(
    actor: AIThrottleActor,
    identity: string,
  ): Promise<AIThrottleResult> {
    const policy = AI_THROTTLING_LIMITS[actor];
    const identityHash = createHash('sha256').update(identity).digest('hex');
    const key = `ai:throttle:v1:${actor}:${identityHash}`;

    try {
      const result = (await this.redis.eval(
        INCREMENT_WINDOW_SCRIPT,
        1,
        key,
        policy.windowMs,
      )) as [number | string, number | string];

      const current = Number(result[0]);
      const resetAfterMs = Number(result[1]);

      return {
        limit: policy.limit,
        current,
        remaining: Math.max(0, policy.limit - current),
        resetAfterMs,
      };
    } catch {
      throw new ServiceUnavailableException(
        'AI throttling is temporarily unavailable. Please try again shortly.',
      );
    }
  }

  onModuleDestroy(): void {
    this.redis.disconnect();
  }
}
