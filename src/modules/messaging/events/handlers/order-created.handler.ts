import { Injectable } from '@nestjs/common';
import { DispatchConfiguredNotificationService } from '../dispatch-configured-notification.service.js';
import type { MessagingNotificationEvent } from '../messaging-event.publisher.js';

@Injectable()
export class OrderCreatedHandler {
  constructor(
    private readonly dispatch: DispatchConfiguredNotificationService,
  ) {}

  async execute(event: MessagingNotificationEvent): Promise<void> {
    await Promise.all([
      this.dispatch.execute('order.created', event),
      this.dispatch.executeForStaff('staff.order-created', event),
    ]);
  }
}
