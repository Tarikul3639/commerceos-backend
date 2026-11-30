import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  AIProviderDefinition,
  AIProviderId,
} from '../../../modules/ai/contracts/ai-provider.interface.js';
import { ANTHROPIC_AI_PROVIDER_CONFIG } from '../providers/anthropic/anthropic.config.js';
import { GOOGLE_AI_PROVIDER_CONFIG } from '../providers/google/google.config.js';
import { OPENAI_AI_PROVIDER_CONFIG } from '../providers/openai/openai.config.js';
import { AICredentialService } from '../security/ai-credential.service.js';

const PROVIDER_DEFINITIONS: readonly AIProviderDefinition[] = [
  OPENAI_AI_PROVIDER_CONFIG,
  GOOGLE_AI_PROVIDER_CONFIG,
  ANTHROPIC_AI_PROVIDER_CONFIG,
];

export interface AIProviderConfiguration {
  id: AIProviderId;
  name: string;
  modelId: string | null;
  configured: boolean;
}

export interface ActiveAIModelConfiguration {
  providerId: AIProviderId;
  modelId: string;
}

/** Resolves non-secret provider/model settings from the backend environment. */
@Injectable()
export class AIConfigurationService {
  constructor(
    private readonly configService: ConfigService,
    private readonly credentialService: AICredentialService,
  ) {}

  getProviders(): AIProviderConfiguration[] {
    return PROVIDER_DEFINITIONS.map((definition) => {
      const modelId =
        this.configService
          .get<string>(definition.modelEnvironmentVariable)
          ?.trim() || null;

      return {
        id: definition.id,
        name: definition.name,
        modelId,
        configured:
          Boolean(modelId) && this.credentialService.isConfigured(definition),
      };
    });
  }

  getActiveModelConfiguration(): ActiveAIModelConfiguration {
    const configuredProvider =
      this.configService.get<string>('AI_DEFAULT_PROVIDER')?.trim() || 'openai'; // AI_DEFAULT_PROVIDER=openai

    if (!this.isProviderId(configuredProvider)) {
      throw new BadRequestException(
        'AI_DEFAULT_PROVIDER must be one of: openai, google, anthropic.',
      );
    }

    const definition = this.getDefinition(configuredProvider);
    const modelId = this.configService
      .get<string>(definition.modelEnvironmentVariable)
      ?.trim();

    if (!modelId) {
      throw new ServiceUnavailableException(
        `The ${definition.name} model is not configured.`,
      );
    }

    if (!this.credentialService.isConfigured(definition)) {
      throw new ServiceUnavailableException(
        `${definition.name} credentials are not configured.`,
      );
    }

    return { providerId: definition.id, modelId };
  }

  getDefinition(providerId: AIProviderId): AIProviderDefinition {
    const definition = PROVIDER_DEFINITIONS.find(
      (provider) => provider.id === providerId,
    );

    if (!definition) {
      throw new BadRequestException(
        `AI provider "${providerId}" is not supported.`,
      );
    }

    return definition;
  }

  private isProviderId(value: string): value is AIProviderId {
    return PROVIDER_DEFINITIONS.some((provider) => provider.id === value);
  }
}
