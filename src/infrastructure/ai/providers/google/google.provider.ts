import { Injectable } from '@nestjs/common';
import { createGoogle } from '@ai-sdk/google';
import type { LanguageModel } from 'ai';
import type { AIProvider } from '../../../../modules/ai/contracts/ai-provider.interface.js';
import { AICredentialService } from '../../security/ai-credential.service.js';
import { GOOGLE_AI_PROVIDER_CONFIG } from './google.config.js';

/** Google Gemini AI SDK adapter. Provider-specific SDK details stay in infrastructure. */
@Injectable()
export class GoogleProvider implements AIProvider {
  readonly id = GOOGLE_AI_PROVIDER_CONFIG.id;
  readonly name = GOOGLE_AI_PROVIDER_CONFIG.name;

  constructor(private readonly credentialService: AICredentialService) {}

  getModel(modelId: string): LanguageModel {
    const google = createGoogle({
      apiKey: this.credentialService.getApiKey(GOOGLE_AI_PROVIDER_CONFIG),
    });

    return google(modelId);
  }
}
