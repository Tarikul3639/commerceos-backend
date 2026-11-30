import { Injectable } from '@nestjs/common';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';
import type { AIProvider } from '../../../../modules/ai/contracts/ai-provider.interface.js';
import { AICredentialService } from '../../security/ai-credential.service.js';
import { META_AI_BASE_URL, META_AI_PROVIDER_CONFIG } from './meta.config.js';

/**
 * Meta Model API adapter. Meta exposes an OpenAI-compatible Chat Completions API,
 * so this adapter reuses the installed OpenAI SDK with Meta's base URL.
 */
@Injectable()
export class MetaProvider implements AIProvider {
  readonly id = META_AI_PROVIDER_CONFIG.id;
  readonly name = META_AI_PROVIDER_CONFIG.name;

  constructor(private readonly credentialService: AICredentialService) {}

  getModel(modelId: string): LanguageModel {
    const meta = createOpenAI({
      apiKey: this.credentialService.getApiKey(META_AI_PROVIDER_CONFIG),
      baseURL: META_AI_BASE_URL,
    });

    return meta.chat(modelId);
  }
}
