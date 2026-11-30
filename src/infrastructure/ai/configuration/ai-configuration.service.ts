import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service.js';
import type {
  AIProviderDefinition,
  AIProviderId,
} from '../../../modules/ai/contracts/ai-provider.interface.js';
import { ANTHROPIC_AI_PROVIDER_CONFIG } from '../providers/anthropic/anthropic.config.js';
import { GOOGLE_AI_PROVIDER_CONFIG } from '../providers/google/google.config.js';
import { META_AI_PROVIDER_CONFIG } from '../providers/meta/meta.config.js';
import { OPENAI_AI_PROVIDER_CONFIG } from '../providers/openai/openai.config.js';
import { AICredentialService } from '../security/ai-credential.service.js';

const PROVIDER_DEFINITIONS: readonly AIProviderDefinition[] = [
  OPENAI_AI_PROVIDER_CONFIG,
  GOOGLE_AI_PROVIDER_CONFIG,
  ANTHROPIC_AI_PROVIDER_CONFIG,
  META_AI_PROVIDER_CONFIG,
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

/** Resolves persisted non-secret AI settings and server-managed credentials. */
@Injectable()
export class AIConfigurationService {
  constructor(
    private readonly configService: ConfigService,
    private readonly credentialService: AICredentialService,
    private readonly prisma: PrismaService,
  ) {}

  async getProviders(): Promise<AIProviderConfiguration[]> {
    const settings = await this.getSettings();
    return PROVIDER_DEFINITIONS.map((definition) => ({
      id: definition.id,
      name: definition.name,
      modelId: settings[this.modelField(definition.id)],
      configured: this.credentialService.isConfigured(definition),
    }));
  }

  async getActiveModelConfiguration(): Promise<ActiveAIModelConfiguration> {
    const settings = await this.getSettings();
    const providerId = settings.activeProvider as AIProviderId;
    if (!this.isProviderId(providerId)) {
      throw new BadRequestException('The saved AI provider is not supported.');
    }
    const definition = this.getDefinition(providerId);
    const modelId = settings[this.modelField(providerId)].trim();
    if (!modelId)
      throw new ServiceUnavailableException(
        `The ${definition.name} model is not configured.`,
      );
    if (!this.credentialService.isConfigured(definition)) {
      throw new ServiceUnavailableException(
        `${definition.name} credentials are not configured.`,
      );
    }
    return { providerId, modelId };
  }

  getDefinition(providerId: AIProviderId): AIProviderDefinition {
    const definition = PROVIDER_DEFINITIONS.find(
      (provider) => provider.id === providerId,
    );
    if (!definition)
      throw new BadRequestException(
        `AI provider "${providerId}" is not supported.`,
      );
    return definition;
  }

  private async getSettings() {
    return this.prisma.aISettings.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        activeProvider:
          this.configService.get<string>('AI_DEFAULT_PROVIDER')?.trim() ||
          'openai',
        openaiModel:
          this.configService.get<string>('AI_OPENAI_MODEL')?.trim() ||
          'gpt-4.1-mini',
        googleModel:
          this.configService.get<string>('AI_GOOGLE_MODEL')?.trim() ||
          'gemini-2.5-flash',
        anthropicModel:
          this.configService.get<string>('AI_ANTHROPIC_MODEL')?.trim() ||
          'claude-sonnet-4-20250514',
        metaModel:
          this.configService.get<string>('AI_META_MODEL')?.trim() ||
          'muse-spark-1.3',
      },
      update: {},
    });
  }

  private modelField(providerId: AIProviderId) {
    switch (providerId) {
      case 'openai':
        return 'openaiModel';
      case 'google':
        return 'googleModel';
      case 'anthropic':
        return 'anthropicModel';
      case 'meta':
        return 'metaModel';
    }
  }

  private isProviderId(value: string): value is AIProviderId {
    return PROVIDER_DEFINITIONS.some((provider) => provider.id === value);
  }
}
