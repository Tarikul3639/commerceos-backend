import type { AIProviderDefinition } from '../../../../modules/ai/contracts/ai-provider.interface.js';

export const META_AI_PROVIDER_CONFIG = {
  id: 'meta',
  name: 'Meta (Muse)',
  apiKeyEnvironmentVariable: 'MODEL_API_KEY',
  modelEnvironmentVariable: 'AI_META_MODEL',
} as const satisfies AIProviderDefinition;

export const META_AI_BASE_URL = 'https://api.meta.ai/v1';
