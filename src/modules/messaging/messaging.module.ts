import { Module } from '@nestjs/common';
import { MessagingController } from './controllers/messaging.controller.js';
import { MessagingWebhookController } from './controllers/messaging-webhook.controller.js';
import {
  MESSAGE_WEBHOOK_PROVIDERS,
  MESSAGING_STRATEGIES,
} from './core/constants/messaging.tokens.js';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { MessagingInfrastructureModule } from '../../infrastructure/messaging/messaging-infrastructure.module.js';
import { MessagingWorker } from '../../infrastructure/messaging/queue/messaging.worker.js';
import { EmailStrategy } from './strategies/email/email.strategy.js';
import { SystemNotificationStrategy } from './strategies/system/system-notification.strategy.js';
import { WhatsAppStrategy } from './strategies/whatsapp/whatsapp.strategy.js';
import { MessagingStrategyFactory } from './strategies/messaging-strategy.factory.js';
import { CreateMessageService } from './services/create-message.service.js';
import { DispatchMessageService } from './services/dispatch-message.service.js';
import { MessagePreferenceService } from './services/message-preference.service.js';
import { MessageStatusService } from './services/message-status.service.js';
import { ResolveRecipientService } from './services/resolve-recipient.service.js';
import { ResolveTemplateService } from './services/resolve-template.service.js';
import { RetryMessageService } from './services/retry-message.service.js';
import { TemplateResolver } from './templates/registry/template-resolver.js';
import { MessagingEventPublisher } from './events/messaging-event.publisher.js';
import { MessagingEventListener } from './events/messaging-event.listener.js';
import { DispatchConfiguredNotificationService } from './events/dispatch-configured-notification.service.js';
import { UserRegisteredHandler } from './events/handlers/user-registered.handler.js';
import { PasswordResetHandler } from './events/handlers/password-reset.handler.js';
import { OrderCreatedHandler } from './events/handlers/order-created.handler.js';
import { OrderUpdatedHandler } from './events/handlers/order-updated.handler.js';
import { OrderCancelledHandler } from './events/handlers/order-cancelled.handler.js';
import { PaymentSuccessfulHandler } from './events/handlers/payment-successful.handler.js';
import { PaymentFailedHandler } from './events/handlers/payment-failed.handler.js';
import { LowStockHandler } from './events/handlers/low-stock.handler.js';
import { StockOutHandler } from './events/handlers/stock-out.handler.js';
import { CustomerLifecycleNotificationHandler } from './events/handlers/customer-lifecycle-notification.handler.js';
import { NotificationEventSettingsService } from './management/services/notification-event-settings.service.js';
import { MessageSettingsController } from './management/controllers/message-settings.controller.js';
import { MessagesController } from './management/controllers/messages.controller.js';
import { NotificationsController } from './management/controllers/notifications.controller.js';
import { GetMessagesService } from './management/services/get-messages.service.js';
import { GetMessageByIdService } from './management/services/get-message-by-id.service.js';
import { GetMessageSummaryService } from './management/services/get-message-summary.service.js';
import { UpdateMessageSettingsService } from './management/services/update-message-settings.service.js';
import { GetNotificationsService } from './management/services/get-notifications.service.js';
import { GetNotificationByIdService } from './management/services/get-notification-by-id.service.js';
import { GetNotificationSummaryService } from './management/services/get-notification-summary.service.js';
import { MarkNotificationReadService } from './management/services/mark-notification-read.service.js';
import { MarkAllNotificationsReadService } from './management/services/mark-all-notifications-read.service.js';
import { DeleteNotificationService } from './management/services/delete-notification.service.js';
import { CreateNotificationService } from './management/services/create-notification.service.js';

@Module({
  imports: [DatabaseModule, MessagingInfrastructureModule],
  controllers: [
    MessagingController,
    MessagingWebhookController,
    MessagesController,
    MessageSettingsController,
    NotificationsController,
  ],
  providers: [
    TemplateResolver,
    ResolveRecipientService,
    ResolveTemplateService,
    MessagePreferenceService,
    MessageStatusService,
    DispatchMessageService,
    RetryMessageService,
    CreateMessageService,
    EmailStrategy,
    SystemNotificationStrategy,
    WhatsAppStrategy,
    MessagingWorker,
    MessagingEventPublisher,
    MessagingEventListener,
    DispatchConfiguredNotificationService,
    UserRegisteredHandler,
    PasswordResetHandler,
    OrderCreatedHandler,
    OrderUpdatedHandler,
    OrderCancelledHandler,
    PaymentSuccessfulHandler,
    PaymentFailedHandler,
    LowStockHandler,
    StockOutHandler,
    CustomerLifecycleNotificationHandler,
    GetMessagesService,
    GetMessageByIdService,
    GetMessageSummaryService,
    UpdateMessageSettingsService,
    NotificationEventSettingsService,
    GetNotificationsService,
    GetNotificationByIdService,
    GetNotificationSummaryService,
    MarkNotificationReadService,
    MarkAllNotificationsReadService,
    DeleteNotificationService,
    CreateNotificationService,
    {
      provide: MESSAGING_STRATEGIES,
      useFactory: (
        email: EmailStrategy,
        system: SystemNotificationStrategy,
        whatsapp: WhatsAppStrategy,
      ) => [email, system, whatsapp],
      inject: [EmailStrategy, SystemNotificationStrategy, WhatsAppStrategy],
    },
    MessagingStrategyFactory,
    { provide: MESSAGE_WEBHOOK_PROVIDERS, useValue: [] },
  ],
  exports: [
    CreateMessageService,
    DispatchMessageService,
    NotificationEventSettingsService,
    MessageStatusService,
    RetryMessageService,
    MessagingEventPublisher,
    CreateNotificationService,
  ],
})
export class MessagingModule {}
