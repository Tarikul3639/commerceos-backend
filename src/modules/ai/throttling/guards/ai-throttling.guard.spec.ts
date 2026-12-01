import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { AIThrottlingGuard } from './ai-throttling.guard.js';
import { AIThrottlingService } from '../services/ai-throttling.service.js';

describe('AIThrottlingGuard', () => {
  let throttling: { consume: ReturnType<typeof vi.fn> };
  let guard: AIThrottlingGuard;
  let request: Record<string, unknown>;
  let response: { setHeader: ReturnType<typeof vi.fn> };

  const createContext = () =>
    ({
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    throttling = {
      consume: vi.fn().mockResolvedValue({
        limit: 20,
        current: 1,
        remaining: 19,
        resetAfterMs: 30_000,
      }),
    };
    guard = new AIThrottlingGuard(throttling as unknown as AIThrottlingService);
    request = {
      originalUrl: '/api/v1/ai/chat',
      baseUrl: '',
      path: '/api/v1/ai/chat',
      ip: '127.0.0.1',
      user: { id: 'staff-1', role: 'ADMIN' },
    };
    response = { setHeader: vi.fn() };
  });

  it('applies the authenticated staff role limit using the user identity', async () => {
    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(throttling.consume).toHaveBeenCalledWith('ADMIN', 'staff-1');
    expect(response.setHeader).toHaveBeenCalledWith(
      'X-RateLimit-Remaining',
      19,
    );
  });

  it('uses the guest IP for public chat requests', async () => {
    request = {
      originalUrl: '/api/v1/ai/public/chat',
      baseUrl: '',
      path: '/api/v1/ai/public/chat',
      ip: '192.0.2.10',
    };

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(throttling.consume).toHaveBeenCalledWith('GUEST', '192.0.2.10');
  });

  it('returns HTTP 429 after the configured limit is exceeded', async () => {
    throttling.consume.mockResolvedValue({
      limit: 5,
      current: 6,
      remaining: 0,
      resetAfterMs: 10_000,
    });

    const activation = guard.canActivate(createContext());
    await expect(activation).rejects.toBeInstanceOf(HttpException);
    await expect(activation).rejects.toMatchObject({
      response: {
        statusCode: 429,
        retryAfterSeconds: 10,
      },
    });
    expect(response.setHeader).toHaveBeenCalledWith('Retry-After', 10);
  });
});
