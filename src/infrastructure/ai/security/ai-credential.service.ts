import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AIProviderDefinition } from '../../../modules/ai/contracts/ai-provider.interface.js';

/** Reads provider credentials from backend-only environment configuration. */
@Injectable()
export class AICredentialService {
  constructor(private readonly configService: ConfigService) {}

  getApiKey(provider: AIProviderDefinition): string {
    const apiKey = this.configService
      .get<string>(provider.apiKeyEnvironmentVariable)
      ?.trim();

    if (!apiKey) {
      throw new ServiceUnavailableException(
        `${provider.name} credentials are not configured.`,
      );
    }

    return apiKey;
  }

  isConfigured(provider: AIProviderDefinition): boolean {
    return Boolean(
      this.configService
        .get<string>(provider.apiKeyEnvironmentVariable)
        ?.trim(),
    );
  }
}
