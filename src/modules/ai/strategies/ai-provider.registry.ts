import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type {
  AIProvider,
  AIProviderId,
} from '../contracts/ai-provider.interface.js';
import { AI_PROVIDER_ADAPTERS } from '../contracts/ai-provider.tokens.js';

/** Holds the provider adapters registered by the infrastructure layer. */
@Injectable()
export class AIProviderRegistry {
  private readonly providersById: Map<AIProviderId, AIProvider>;

  constructor(@Inject(AI_PROVIDER_ADAPTERS) providers: AIProvider[]) {
    this.providersById = new Map();

    for (const provider of providers) {
      if (this.providersById.has(provider.id)) {
        throw new Error(`Multiple AI providers registered for ${provider.id}.`);
      }

      this.providersById.set(provider.id, provider);
    }
  }

  get(providerId: AIProviderId): AIProvider {
    const provider = this.providersById.get(providerId);

    if (!provider) {
      throw new BadRequestException(
        `AI provider ${providerId} is not registered.`,
      );
    }

    return provider;
  }

  getAll(): readonly AIProvider[] {
    return [...this.providersById.values()];
  }
}
