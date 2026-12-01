import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CartModule } from '../carts/cart.module.js';
import { DashboardModule } from '../dashboard/dashboard.module.js';
import { SearchModule } from '../search/search.module.js';
import { CustomerModule } from '../customers/customer.module.js';
import { OrderModule } from '../orders/order.module.js';
import { ProductModule } from '../catalog/products/product.module.js';
import { AIAccessModule } from './access/access.module.js';
import { AIKnowledgeModule } from './knowledge/knowledge.module.js';
import { AIThrottlingModule } from './throttling/ai-throttling.module.js';
import { AIThrottlingGuard } from './throttling/guards/ai-throttling.guard.js';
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
import { CartToolService } from './tools/cart/cart-tool.service.js';
import { CartTools } from './tools/cart/cart.tools.js';
import { DashboardTools } from './tools/dashboard/dashboard.tools.js';
import { SearchTools } from './tools/search/search.tools.js';
import { CustomerToolService } from './tools/customer/customer-tool.service.js';
import { CustomerTools } from './tools/customer/customer.tools.js';
import { OrderToolService } from './tools/order/order-tool.service.js';
import { OrderTools } from './tools/order/order.tools.js';
import { ProductToolService } from './tools/product/product-tool.service.js';
import { ProductTools } from './tools/product/product.tools.js';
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
  imports: [
    AuthModule,
    SettingsModule,
    AIAccessModule,
    AIKnowledgeModule,
    AIThrottlingModule,
    ProductModule,
    OrderModule,
    CustomerModule,
    CartModule,
    DashboardModule,
    SearchModule,
  ],
  controllers: [
    AIController,
    CustomerAIController,
    PublicAIController,
    AISettingsController,
  ],
  providers: [
    AICredentialService,
    AIConfigurationService,
    AIThrottlingGuard,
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
    ProductToolService,
    ProductTools,
    OrderToolService,
    OrderTools,
    CustomerToolService,
    CustomerTools,
    CartToolService,
    CartTools,
    DashboardTools,
    SearchTools,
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
    ProductToolService,
    ProductTools,
    OrderToolService,
    OrderTools,
    CustomerToolService,
    CustomerTools,
    CartToolService,
    CartTools,
    SearchTools,
    AIToolRegistry,
    AIToolFactory,
    StreamChatService,
    GenerateTextService,
    GenerateObjectService,
    GetAIProvidersService,
  ],
})
export class AIModule {}
