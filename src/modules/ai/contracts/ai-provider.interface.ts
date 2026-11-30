import type { LanguageModel } from 'ai';

export type AIProviderId = 'openai' | 'google' | 'anthropic';

/** Public provider metadata used by the application layer; never contains credentials. */
export interface AIProviderDefinition {
  readonly id: AIProviderId;
  readonly name: string;
  readonly apiKeyEnvironmentVariable: string; // File name of ENV Example: OPENAI_API_KEY
  readonly modelEnvironmentVariable: string; // File name of env example: OPENAI_MODEL
}

/** Provider-neutral port. Concrete SDK construction stays in infrastructure. */
export interface AIProvider {
  readonly id: AIProviderId;
  readonly name: string;
  getModel(modelId: string): LanguageModel;
}
