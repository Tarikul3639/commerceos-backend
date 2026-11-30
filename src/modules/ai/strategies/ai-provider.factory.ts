import { Injectable } from '@nestjs/common';
import type { LanguageModel } from 'ai';
import type {
  AIProvider,
  AIProviderId,
} from '../contracts/ai-provider.interface.js';
import { AIConfigurationService } from '../../../infrastructure/ai/configuration/ai-configuration.service.js';
import { AIProviderRegistry } from './ai-provider.registry.js';

export interface ResolvedAIModel {
  providerId: AIProviderId;
  modelId: string;
  model: LanguageModel;
}

/** Resolves the active provider/model from persisted settings for every request. */
@Injectable()
export class AIProviderFactory {
  constructor(
    private readonly configurationService: AIConfigurationService,
    private readonly providerRegistry: AIProviderRegistry,
  ) {}

  async resolveActiveModel(): Promise<ResolvedAIModel> {
    const configuration =
      await this.configurationService.getActiveModelConfiguration();
    const provider: AIProvider = this.providerRegistry.get(
      configuration.providerId,
    );
    return {
      providerId: configuration.providerId,
      modelId: configuration.modelId,
      model: provider.getModel(configuration.modelId),
    };
  }
}
