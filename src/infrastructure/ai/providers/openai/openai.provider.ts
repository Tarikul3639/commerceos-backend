import { Injectable } from '@nestjs/common';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';
import type { AIProvider } from '../../../../modules/ai/contracts/ai-provider.interface.js';
import { AICredentialService } from '../../security/ai-credential.service.js';
import { OPENAI_AI_PROVIDER_CONFIG } from './openai.config.js';

/** OpenAI AI SDK adapter. Provider-specific SDK details stay in infrastructure. */
@Injectable()
export class OpenAIProvider implements AIProvider {
  readonly id = OPENAI_AI_PROVIDER_CONFIG.id;
  readonly name = OPENAI_AI_PROVIDER_CONFIG.name;

  constructor(private readonly credentialService: AICredentialService) {}

  getModel(modelId: string): LanguageModel {
    const openai = createOpenAI({
      apiKey: this.credentialService.getApiKey(OPENAI_AI_PROVIDER_CONFIG),
    });

    return openai(modelId);
  }
}
