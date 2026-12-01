import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import { AIAccessPolicyService } from './ai-access-policy.service.js';
import { AIAccessStrategy } from '../strategies/ai-access.strategy.js';

/** Resolves persisted AI access for the trusted request actor. */
@Injectable()
export class AIAccessResolverService {
  constructor(
    private readonly policies: AIAccessPolicyService,
    private readonly strategy: AIAccessStrategy,
  ) {}

  async canUse(context: AIRequestContext): Promise<boolean> {
    const identity = this.strategy.resolve(context);
    return this.policies.getEnabled(identity.id);
  }

  async assertCanUse(context: AIRequestContext): Promise<void> {
    if (!(await this.canUse(context))) {
      throw new ForbiddenException(
        'AI access is disabled for this account type.',
      );
    }
  }
}
