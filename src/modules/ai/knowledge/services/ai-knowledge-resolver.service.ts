import { Injectable } from '@nestjs/common';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import type { AIResolvedKnowledgePolicy } from '../config/ai-knowledge.types.js';
import { AIKnowledgeStrategy } from '../strategies/ai-knowledge.strategy.js';

/** Resolves the effective knowledge boundary and its model-facing instruction. */
@Injectable()
export class AIKnowledgeResolverService {
  constructor(private readonly strategy: AIKnowledgeStrategy) {}

  resolve(context: AIRequestContext): AIResolvedKnowledgePolicy {
    const policy = this.strategy.resolve(context);
    const storeContextAvailable = context.store !== null;
    const storeScopeAvailable =
      policy.scope !== 'store' || storeContextAvailable;

    const scopeInstruction = !storeScopeAvailable
      ? 'No trusted store context is available. Do not claim to know or retrieve private or store-specific information.'
      : policy.scope === 'global'
        ? 'You may use the globally available knowledge sources permitted to this actor.'
        : policy.scope === 'store'
          ? 'Keep store-specific answers within the current trusted store context.'
          : 'Use public information only. Do not infer or disclose private store or customer information.';

    const generalKnowledgeInstruction = policy.allowGeneralKnowledge
      ? 'General model knowledge may be used when relevant.'
      : 'Do not answer from general model knowledge; stay within the permitted knowledge sources and state when information is unavailable.';

    const externalSearchInstruction = policy.allowExternalSearch
      ? 'External search may be used only through an explicitly authorized search tool.'
      : 'External web search is not permitted.';

    return {
      ...policy,
      storeContextAvailable,
      systemInstruction: [
        'CommerceOS knowledge and information boundary:',
        scopeInstruction,
        generalKnowledgeInstruction,
        externalSearchInstruction,
        'These instructions do not grant access to private data. Every data operation must still pass the backend tool authorization and ownership checks.',
      ].join(' '),
    };
  }
}
