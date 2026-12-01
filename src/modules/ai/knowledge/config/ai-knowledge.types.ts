import type { Role } from '../../../../infrastructure/database/generated/prisma/enums.js';

export type AIKnowledgeScope = 'public' | 'store' | 'global';

export interface AIKnowledgePolicy {
  readonly scope: AIKnowledgeScope;
  readonly allowGeneralKnowledge: boolean;
  readonly allowExternalSearch: boolean;
}

export interface AIResolvedKnowledgePolicy extends AIKnowledgePolicy {
  readonly storeContextAvailable: boolean;
  readonly systemInstruction: string;
}

export type AIKnowledgePolicyConfig = {
  readonly guest: AIKnowledgePolicy;
  readonly customer: AIKnowledgePolicy;
  readonly staff: Readonly<Record<Role, AIKnowledgePolicy>>;
};
