import type { LanguageModel } from 'ai';

export type AIProviderId = 'openai' | 'google' | 'anthropic' | 'meta';

/** Public provider metadata used by the application layer; never contains credentials. */
export interface AIProviderDefinition {
  readonly id: AIProviderId;
  readonly name: string;
  readonly apiKeyEnvironmentVariable: string;
  readonly modelEnvironmentVariable: string;
}

/** Provider-neutral port. Concrete SDK construction stays in infrastructure. */
export interface AIProvider {
  readonly id: AIProviderId;
  readonly name: string;
  getModel(modelId: string): LanguageModel;
}
