import type { AIProviderDefinition } from '../../../../modules/ai/contracts/ai-provider.interface.js';

export const ANTHROPIC_AI_PROVIDER_CONFIG = {
  id: 'anthropic',
  name: 'Anthropic',
  apiKeyEnvironmentVariable: 'ANTHROPIC_API_KEY',
  modelEnvironmentVariable: 'AI_ANTHROPIC_MODEL',
} as const satisfies AIProviderDefinition;
