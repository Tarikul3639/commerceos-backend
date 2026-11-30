import { Injectable } from '@nestjs/common';
import { createAnthropic } from '@ai-sdk/anthropic';
import type { LanguageModel } from 'ai';
import type { AIProvider } from '../../../../modules/ai/contracts/ai-provider.interface.js';
import { AICredentialService } from '../../security/ai-credential.service.js';
import { ANTHROPIC_AI_PROVIDER_CONFIG } from './anthropic.config.js';

/** Anthropic Claude AI SDK adapter. Provider-specific SDK details stay in infrastructure. */
@Injectable()
export class AnthropicProvider implements AIProvider {
  readonly id = ANTHROPIC_AI_PROVIDER_CONFIG.id;
  readonly name = ANTHROPIC_AI_PROVIDER_CONFIG.name;

  constructor(private readonly credentialService: AICredentialService) {}

  getModel(modelId: string): LanguageModel {
    const anthropic = createAnthropic({
      apiKey: this.credentialService.getApiKey(ANTHROPIC_AI_PROVIDER_CONFIG),
    });

    return anthropic(modelId);
  }
}
