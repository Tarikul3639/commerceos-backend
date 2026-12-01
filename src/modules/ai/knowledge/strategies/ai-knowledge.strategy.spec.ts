import { describe, expect, it } from 'vitest';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import { AIKnowledgeStrategy } from './ai-knowledge.strategy.js';

describe('AIKnowledgeStrategy', () => {
  const strategy = new AIKnowledgeStrategy();

  it('resolves the guest policy without trusting request payload data', () => {
    const context: AIRequestContext = {
      actor: { type: 'guest', authenticated: false },
      store: null,
      channel: 'storefront',
    };

    expect(strategy.resolve(context)).toEqual({
      scope: 'public',
      allowGeneralKnowledge: false,
      allowExternalSearch: false,
    });
  });

  it('resolves the configured staff policy from the verified role', () => {
    const context: AIRequestContext = {
      actor: {
        type: 'staff',
        authenticated: true,
        userId: 'verified-staff',
        role: 'SUPER_ADMIN',
      },
      store: null,
      channel: 'admin',
    };

    expect(strategy.resolve(context)).toEqual({
      scope: 'global',
      allowGeneralKnowledge: true,
      allowExternalSearch: false,
    });
  });
});
