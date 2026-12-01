import { describe, expect, it, vi } from 'vitest';
import type { AIContextFactory } from './ai-context.factory.js';
import { AIContextService } from './ai-context.service.js';

describe('AIContextService', () => {
  it('delegates context creation to the factory', () => {
    const context = {
      actor: { type: 'guest', authenticated: false },
      store: null,
      channel: 'api',
    } as const;
    const create = vi.fn(() => context);
    const service = new AIContextService({
      create,
    } as unknown as AIContextFactory);
    const input = { channel: 'api' as const };

    expect(service.create(input)).toBe(context);
    expect(create).toHaveBeenCalledWith(input);
  });
});
