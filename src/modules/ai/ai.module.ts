import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AIAccessModule } from './access/access.module.js';
import { AIKnowledgeModule } from './knowledge/knowledge.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { AIConfigurationService } from '../../infrastructure/ai/configuration/ai-configuration.service.js';
import { AnthropicProvider } from '../../infrastructure/ai/providers/anthropic/anthropic.provider.js';
import { GoogleProvider } from '../../infrastructure/ai/providers/google/google.provider.js';
import { MetaProvider } from '../../infrastructure/ai/providers/meta/meta.provider.js';
import { OpenAIProvider } from '../../infrastructure/ai/providers/openai/openai.provider.js';
import { AICredentialService } from '../../infrastructure/ai/security/ai-credential.service.js';
import { AIContextFactory } from './context/ai-context.factory.js';
import { AIContextService } from './context/ai-context.service.js';
import { AIController } from './controllers/ai.controller.js';
import { CustomerAIController } from './controllers/customer-ai.controller.js';
import { PublicAIController } from './controllers/public-ai.controller.js';
import { AISettingsController } from './controllers/ai-settings.controller.js';
import { AI_PROVIDER_ADAPTERS } from './contracts/ai-provider.tokens.js';
import { AIAuthorizationService } from './security/ai-authorization.service.js';
import { AIToolPermissionService } from './security/ai-tool-permission.service.js';
import { AIToolFactory } from './tools/registry/ai-tool.factory.js';
import { AIToolRegistry } from './tools/registry/ai-tool.registry.js';
import { StoreToolService } from './tools/store/store-tool.service.js';
import { StoreTools } from './tools/store/store.tools.js';
import { AISettingsService } from './services/ai-settings.service.js';
import { GenerateObjectService } from './services/generate-object.service.js';
import { GenerateTextService } from './services/generate-text.service.js';
import { GetAIProvidersService } from './services/get-ai-providers.service.js';
import { StreamChatService } from './services/stream-chat.service.js';
import { AIProviderFactory } from './strategies/ai-provider.factory.js';
import { AIProviderRegistry } from './strategies/ai-provider.registry.js';

@Module({
  imports: [AuthModule, SettingsModule, AIAccessModule, AIKnowledgeModule],
  controllers: [
    AIController,
    CustomerAIController,
    PublicAIController,
    AISettingsController,
  ],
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
    AIContextFactory,
    AIContextService,
    AIToolPermissionService,
    AIAuthorizationService,
    StoreToolService,
    StoreTools,
    AIToolRegistry,
    AIToolFactory,
    StreamChatService,
    GenerateTextService,
    GenerateObjectService,
    GetAIProvidersService,
  ],
  exports: [
    AIConfigurationService,
    AIProviderRegistry,
    AIProviderFactory,
    AIContextService,
    AIToolPermissionService,
    AIAuthorizationService,
    StoreToolService,
    StoreTools,
    AIToolRegistry,
    AIToolFactory,
    StreamChatService,
    GenerateTextService,
    GenerateObjectService,
    GetAIProvidersService,
  ],
})
export class AIModule {}
