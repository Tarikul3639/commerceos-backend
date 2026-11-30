import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { AICredentialService } from '../../../infrastructure/ai/security/ai-credential.service.js';
import { AIConfigurationService } from '../../../infrastructure/ai/configuration/ai-configuration.service.js';
import type { AIProviderId } from '../contracts/ai-provider.interface.js';
import type { UpdateAISettingsRequestDto } from '../dto/requests/update-ai-settings.request.dto.js';

const PROVIDER_MODEL_FIELDS = {
  openai: 'openaiModel',
  google: 'googleModel',
  anthropic: 'anthropicModel',
  meta: 'metaModel',
} as const;

/** Stores non-secret AI routing preferences; provider credentials stay in server environment secrets. */
@Injectable()
export class AISettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly credentials: AICredentialService,
    private readonly configuration: AIConfigurationService,
  ) {}

  async get() {
    const settings = await this.getOrCreate();
    const definition = this.configuration.getDefinition(
      settings.activeProvider as AIProviderId,
    );
    return {
      activeProvider: settings.activeProvider as AIProviderId,
      openaiModel: settings.openaiModel,
      googleModel: settings.googleModel,
      anthropicModel: settings.anthropicModel,
      metaModel: settings.metaModel,
      activeProviderConfigured: this.credentials.isConfigured(definition),
      updatedAt: settings.updatedAt,
    };
  }

  async update(dto: UpdateAISettingsRequestDto) {
    const current = await this.getOrCreate();
    const next = {
      activeProvider: dto.activeProvider,
      openaiModel: dto.openaiModel?.trim() ?? current.openaiModel,
      googleModel: dto.googleModel?.trim() ?? current.googleModel,
      anthropicModel: dto.anthropicModel?.trim() ?? current.anthropicModel,
      metaModel: dto.metaModel?.trim() ?? current.metaModel,
    };
    for (const provider of ['openai', 'google', 'anthropic', 'meta'] as const) {
      if (!next[PROVIDER_MODEL_FIELDS[provider]]) {
        throw new BadRequestException(
          `A model ID is required for ${provider}.`,
        );
      }
    }
    const definition = this.configuration.getDefinition(next.activeProvider);
    if (!this.credentials.isConfigured(definition)) {
      throw new ServiceUnavailableException(
        `${definition.name} API credentials are not configured on the server. Add ${definition.apiKeyEnvironmentVariable} before selecting this provider.`,
      );
    }
    await this.prisma.aISettings.upsert({
      where: { id: 'default' },
      create: { id: 'default', ...next },
      update: next,
    });
    return this.get();
  }

  private async getOrCreate() {
    return this.prisma.aISettings.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        activeProvider:
          this.config.get<string>('AI_DEFAULT_PROVIDER')?.trim() || 'openai',
        openaiModel:
          this.config.get<string>('AI_OPENAI_MODEL')?.trim() || 'gpt-4.1-mini',
        googleModel:
          this.config.get<string>('AI_GOOGLE_MODEL')?.trim() ||
          'gemini-2.5-flash',
        anthropicModel:
          this.config.get<string>('AI_ANTHROPIC_MODEL')?.trim() ||
          'claude-sonnet-4-20250514',
        metaModel:
          this.config.get<string>('AI_META_MODEL')?.trim() || 'muse-spark-1.3',
      },
      update: {},
    });
  }
}
