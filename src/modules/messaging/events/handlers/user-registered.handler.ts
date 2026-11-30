import { Injectable } from '@nestjs/common';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { DispatchConfiguredNotificationService } from '../dispatch-configured-notification.service.js';
import type { MessagingNotificationEvent } from '../messaging-event.publisher.js';

@Injectable()
export class UserRegisteredHandler {
  constructor(
    private readonly dispatch: DispatchConfiguredNotificationService,
  ) {}

  execute(event: MessagingNotificationEvent): Promise<void> {
    return this.dispatch.execute(
      'auth.user-registered',
      event,
      MessageType.AUTHENTICATION,
    );
  }
}
