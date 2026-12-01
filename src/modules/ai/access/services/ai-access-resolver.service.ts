import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import { AIAccessPolicyService } from './ai-access-policy.service.js';
import { AIAccessStrategy } from '../strategies/ai-access.strategy.js';

/** Enforces persisted AI access before any model inference is started. */
@Injectable()
export class AIAccessResolverService {
  constructor(
    private readonly policies: AIAccessPolicyService,
    private readonly strategy: AIAccessStrategy,
  ) {}

  async assertCanUse(context: AIRequestContext): Promise<void> {
    const identity = this.strategy.resolve(context);
    const enabled = await this.policies.getEnabled(identity.id);

    if (!enabled) {
      throw new ForbiddenException(
        'AI access is disabled for this account type.',
      );
    }
  }
}
