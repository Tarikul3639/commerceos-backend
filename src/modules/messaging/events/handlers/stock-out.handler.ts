import { Injectable } from '@nestjs/common';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { DispatchConfiguredNotificationService } from '../dispatch-configured-notification.service.js';
import type { MessagingNotificationEvent } from '../messaging-event.publisher.js';

@Injectable()
export class StockOutHandler {
  constructor(
    private readonly dispatch: DispatchConfiguredNotificationService,
  ) {}

  execute(event: MessagingNotificationEvent): Promise<void> {
    return this.dispatch.executeForStaff(
      'inventory.stock-out',
      event,
      MessageType.ALERT,
    );
  }
}
