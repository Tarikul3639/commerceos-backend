import { Injectable } from '@nestjs/common';
import { DispatchConfiguredNotificationService } from '../dispatch-configured-notification.service.js';
import type { CustomerLifecycleNotificationEvent } from '../messaging-event.publisher.js';
import type { NotificationEventKey } from '../notification-event.config.js';
import type { TemplateKey } from '../../templates/registry/template.registry.js';

const EVENT_BY_TEMPLATE: Partial<Record<TemplateKey, NotificationEventKey>> = {
  'email.auth.verify-email': 'auth.email-verification',
  'email.returns.return-requested': 'return.requested',
  'email.returns.return-approved': 'return.approved',
  'email.returns.return-rejected': 'return.rejected',
  'email.returns.return-completed': 'return.completed',
  'email.payments.refund-initiated': 'refund.initiated',
  'email.payments.refund-successful': 'refund.succeeded',
  'email.payments.refund-failed': 'refund.failed',
};

@Injectable()
export class CustomerLifecycleNotificationHandler {
  constructor(
    private readonly dispatch: DispatchConfiguredNotificationService,
  ) {}

  execute(event: CustomerLifecycleNotificationEvent): Promise<void> {
    const eventKey = EVENT_BY_TEMPLATE[event.templateKey];
    if (!eventKey) return Promise.resolve();
    return this.dispatch.execute(eventKey, event);
  }
}
