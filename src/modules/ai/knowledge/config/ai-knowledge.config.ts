import type { AIKnowledgePolicyConfig } from './ai-knowledge.types.js';

/**
 * Static knowledge boundaries by trusted actor.
 *
 * Store-scoped retrieval is unavailable until a trusted store resolver is
 * connected to AIRequestContext. External search remains disabled because no
 * external-search tool is currently registered.
 */
export const AI_KNOWLEDGE_CONFIG: AIKnowledgePolicyConfig = {
  guest: {
    scope: 'public',
    allowGeneralKnowledge: false,
    allowExternalSearch: false,
  },
  customer: {
    scope: 'store',
    allowGeneralKnowledge: false,
    allowExternalSearch: false,
  },
  staff: {
    SUPER_ADMIN: {
      scope: 'global',
      allowGeneralKnowledge: true,
      allowExternalSearch: false,
    },
    ADMIN: {
      scope: 'store',
      allowGeneralKnowledge: true,
      allowExternalSearch: false,
    },
    MANAGER: {
      scope: 'store',
      allowGeneralKnowledge: true,
      allowExternalSearch: false,
    },
    EMPLOYEE: {
      scope: 'store',
      allowGeneralKnowledge: false,
      allowExternalSearch: false,
    },
  },
};
