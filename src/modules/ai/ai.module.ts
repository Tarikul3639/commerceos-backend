import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AIConfigurationService } from '../../infrastructure/ai/configuration/ai-configuration.service.js';
import { AnthropicProvider } from '../../infrastructure/ai/providers/anthropic/anthropic.provider.js';
import { GoogleProvider } from '../../infrastructure/ai/providers/google/google.provider.js';
import { MetaProvider } from '../../infrastructure/ai/providers/meta/meta.provider.js';
import { OpenAIProvider } from '../../infrastructure/ai/providers/openai/openai.provider.js';
import { AICredentialService } from '../../infrastructure/ai/security/ai-credential.service.js';
import { AIController } from './controllers/ai.controller.js';
import { AISettingsController } from './controllers/ai-settings.controller.js';
import { AI_PROVIDER_ADAPTERS } from './contracts/ai-provider.tokens.js';
import { AISettingsService } from './services/ai-settings.service.js';
import { GenerateObjectService } from './services/generate-object.service.js';
import { GenerateTextService } from './services/generate-text.service.js';
import { GetAIProvidersService } from './services/get-ai-providers.service.js';
import { StreamChatService } from './services/stream-chat.service.js';
import { AIProviderFactory } from './strategies/ai-provider.factory.js';
import { AIProviderRegistry } from './strategies/ai-provider.registry.js';

@Module({
  imports: [AuthModule],
  controllers: [AIController, AISettingsController],
  providers: [
    AICredentialService,
    AIConfigurationService,
    AISettingsService,
    OpenAIProvider,
    GoogleProvider,
    AnthropicProvider,
    MetaProvider,
    {
      provide: AI_PROVIDER_ADAPTERS,
      useFactory: (
        openai: OpenAIProvider,
        google: GoogleProvider,
        anthropic: AnthropicProvider,
        meta: MetaProvider,
      ) => [openai, google, anthropic, meta],
      inject: [OpenAIProvider, GoogleProvider, AnthropicProvider, MetaProvider],
    },
    AIProviderRegistry,
    AIProviderFactory,
    StreamChatService,
    GenerateTextService,
    GenerateObjectService,
    GetAIProvidersService,
  ],
  exports: [
    AIConfigurationService,
    AIProviderRegistry,
    AIProviderFactory,
    StreamChatService,
    GenerateTextService,
    GenerateObjectService,
    GetAIProvidersService,
  ],
})
export class AIModule {}
