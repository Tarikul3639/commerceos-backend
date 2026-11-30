import type { AIProviderDefinition } from '../../../../modules/ai/contracts/ai-provider.interface.js';

export const OPENAI_AI_PROVIDER_CONFIG = {
  id: 'openai',
  name: 'OpenAI',
  apiKeyEnvironmentVariable: 'OPENAI_API_KEY',
  modelEnvironmentVariable: 'AI_OPENAI_MODEL',
} as const satisfies AIProviderDefinition;
