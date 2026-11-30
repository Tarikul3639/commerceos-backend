import { Injectable } from '@nestjs/common';
import { DispatchConfiguredNotificationService } from '../dispatch-configured-notification.service.js';
import type { MessagingNotificationEvent } from '../messaging-event.publisher.js';

@Injectable()
export class PaymentFailedHandler {
  constructor(
    private readonly dispatch: DispatchConfiguredNotificationService,
  ) {}

  execute(event: MessagingNotificationEvent): Promise<void> {
    return this.dispatch.execute('payment.failed', event);
  }
}
