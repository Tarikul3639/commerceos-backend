import { Injectable } from '@nestjs/common';
import { DispatchConfiguredNotificationService } from '../dispatch-configured-notification.service.js';
import type { OrderUpdatedEvent } from '../messaging-event.publisher.js';

const EVENT_BY_STATUS: Record<
  string,
  'order.processing' | 'order.shipped' | 'order.delivered' | undefined
> = {
  PROCESSING: 'order.processing',
  SHIPPED: 'order.shipped',
  DELIVERED: 'order.delivered',
};

@Injectable()
export class OrderUpdatedHandler {
  constructor(
    private readonly dispatch: DispatchConfiguredNotificationService,
  ) {}

  execute(event: OrderUpdatedEvent): Promise<void> {
    const eventKey = EVENT_BY_STATUS[event.status];
    if (!eventKey) return Promise.resolve();
    return this.dispatch.execute(eventKey, event);
  }
}
