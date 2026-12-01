import { ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import { AIAccessResolverService } from './ai-access-resolver.service.js';
import { AIAccessPolicyService } from './ai-access-policy.service.js';
import { AIAccessStrategy } from '../strategies/ai-access.strategy.js';

describe('AIAccessResolverService', () => {
  const context = {
    actor: { type: 'guest', authenticated: false },
    store: null,
    channel: 'storefront',
  } as AIRequestContext;
  let policies: { getEnabled: ReturnType<typeof vi.fn> };
  let resolver: AIAccessResolverService;

  beforeEach(() => {
    policies = { getEnabled: vi.fn().mockResolvedValue(true) };
    resolver = new AIAccessResolverService(
      policies as unknown as AIAccessPolicyService,
      new AIAccessStrategy(),
    );
  });

  it('allows the actor when its persisted policy is enabled', async () => {
    await expect(resolver.assertCanUse(context)).resolves.toBeUndefined();
    expect(policies.getEnabled).toHaveBeenCalledWith('GUEST:ALL');
  });

  it('rejects the actor when its persisted policy is disabled', async () => {
    policies.getEnabled.mockResolvedValue(false);

    await expect(resolver.assertCanUse(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
