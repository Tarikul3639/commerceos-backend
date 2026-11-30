import type { AIProviderDefinition } from '../../../../modules/ai/contracts/ai-provider.interface.js';

export const GOOGLE_AI_PROVIDER_CONFIG = {
  id: 'google',
  name: 'Google',
  apiKeyEnvironmentVariable: 'GOOGLE_GENERATIVE_AI_API_KEY',
  modelEnvironmentVariable: 'AI_GOOGLE_MODEL',
} as const satisfies AIProviderDefinition;
