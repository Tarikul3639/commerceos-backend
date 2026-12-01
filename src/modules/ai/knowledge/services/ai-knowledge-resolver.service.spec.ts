import { describe, expect, it } from 'vitest';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import { AIKnowledgeStrategy } from '../strategies/ai-knowledge.strategy.js';
import { AIKnowledgeResolverService } from './ai-knowledge-resolver.service.js';

describe('AIKnowledgeResolverService', () => {
  const resolver = new AIKnowledgeResolverService(new AIKnowledgeStrategy());

  it('fails closed for store-scoped knowledge when trusted store context is missing', () => {
    const context: AIRequestContext = {
      actor: {
        type: 'customer',
        authenticated: true,
        customerId: 'verified-customer',
      },
      store: null,
      channel: 'storefront',
    };

    const result = resolver.resolve(context);

    expect(result.storeContextAvailable).toBe(false);
    expect(result.systemInstruction).toContain(
      'No trusted store context is available',
    );
    expect(result.systemInstruction).toContain(
      'Do not answer from general model knowledge',
    );
  });

  it('strictly limits storefront replies to trusted store commerce information', () => {
    const context: AIRequestContext = {
      actor: {
        type: 'customer',
        authenticated: true,
        customerId: 'verified-customer',
      },
      store: {
        id: 'verified-store',
        name: 'CommerceOS Store',
      },
      channel: 'storefront',
    };

    const result = resolver.resolve(context);

    expect(result.systemInstruction).toContain(
      'STRICT STOREFRONT CUSTOMER MODE',
    );
    expect(result.systemInstruction).toContain(
      'Do not answer general knowledge, trivia, entertainment',
    );
    expect(result.systemInstruction).toContain(
      'Never use, cite, invent, or imply access to external websites',
    );
    expect(result.systemInstruction).toContain(
      'INTERNAL IMPLEMENTATION CONFIDENTIALITY',
    );
    expect(result.systemInstruction).toContain(
      'Never disclose, name, list, describe, or explain internal tools',
    );
    expect(result.systemInstruction).toContain(
      'If asked how you found information or which tool you used',
    );
    expect(result.systemInstruction).toContain(
      'Do not claim that a lookup or verification happened unless an authorized tool actually returned',
    );
    expect(result.systemInstruction).toContain(
      'Reply in the same language as the latest customer message',
    );
    expect(result.allowGeneralKnowledge).toBe(false);
    expect(result.allowExternalSearch).toBe(false);
  });

  it('allows general model knowledge only for configured staff roles', () => {
    const context: AIRequestContext = {
      actor: {
        type: 'staff',
        authenticated: true,
        userId: 'verified-admin',
        role: 'ADMIN',
      },
      store: null,
      channel: 'admin',
    };

    const result = resolver.resolve(context);

    expect(result.allowGeneralKnowledge).toBe(true);
    expect(result.systemInstruction).toContain(
      'General model knowledge may be used',
    );
    expect(result.allowExternalSearch).toBe(false);
  });
});
