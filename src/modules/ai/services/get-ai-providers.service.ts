import { Injectable } from '@nestjs/common';
import { AIConfigurationService } from '../../../infrastructure/ai/configuration/ai-configuration.service.js';
import { AIProviderResponseDto } from '../dto/responses/ai-provider.response.dto.js';

/** Returns configured AI provider availability without exposing credentials. */
@Injectable()
export class GetAIProvidersService {
  constructor(private readonly configurationService: AIConfigurationService) {}

  execute(): AIProviderResponseDto[] {
    return this.configurationService.getProviders().map((provider) => ({
      id: provider.id,
      name: provider.name,
      modelId: provider.modelId,
      configured: provider.configured,
    }));
  }
}
