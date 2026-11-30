import { Injectable } from '@nestjs/common';
import { AIConfigurationService } from '../../../infrastructure/ai/configuration/ai-configuration.service.js';
import { AIProviderResponseDto } from '../dto/responses/ai-provider.response.dto.js';

/** Returns provider readiness and selected model metadata without exposing credentials. */
@Injectable()
export class GetAIProvidersService {
  constructor(private readonly configurationService: AIConfigurationService) {}

  async execute(): Promise<AIProviderResponseDto[]> {
    return (await this.configurationService.getProviders()).map((provider) => ({
      id: provider.id,
      name: provider.name,
      modelId: provider.modelId,
      configured: provider.configured,
    }));
  }
}
