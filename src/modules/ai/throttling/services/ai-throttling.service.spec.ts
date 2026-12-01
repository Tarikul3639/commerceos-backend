import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Redis } from 'ioredis';
import { AIThrottlingService } from './ai-throttling.service.js';

describe('AIThrottlingService', () => {
  let redis: {
    eval: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  };
  let service: AIThrottlingService;

  beforeEach(() => {
    redis = {
      eval: vi.fn().mockResolvedValue([2, 45_000]),
      disconnect: vi.fn(),
    };
    service = new AIThrottlingService(redis as unknown as Redis);
  });

  it('uses the role limit and returns the remaining quota', async () => {
    await expect(service.consume('ADMIN', 'staff-1')).resolves.toEqual({
      limit: 20,
      current: 2,
      remaining: 18,
      resetAfterMs: 45_000,
    });
    expect(redis.eval).toHaveBeenCalledWith(
      expect.stringContaining("redis.call('TIME')"),
      1,
      expect.stringContaining('ai:throttle:v1:ADMIN:'),
      60_000,
    );
  });

  it('disconnects its Redis client on module shutdown', () => {
    service.onModuleDestroy();
    expect(redis.disconnect).toHaveBeenCalledOnce();
  });

  it('fails closed when Redis is unavailable', async () => {
    redis.eval.mockRejectedValue(new Error('Redis unavailable'));
    await expect(service.consume('GUEST', '127.0.0.1')).rejects.toThrow(
      'AI throttling is temporarily unavailable.',
    );
  });
});
