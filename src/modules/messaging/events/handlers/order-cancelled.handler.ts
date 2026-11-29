import { Injectable } from '@nestjs/common';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { CreateMessageService } from '../../services/create-message.service.js';
import type { MessagingNotificationEvent } from '../messaging-event.publisher.js';

@Injectable()
export class OrderCancelledHandler {
  constructor(private readonly createMessage: CreateMessageService) {}

  async execute(event: MessagingNotificationEvent): Promise<void> {
    await this.createMessage.execute({
      channel: MessageChannel.EMAIL,
      type: MessageType.TRANSACTIONAL,
      recipient: event.recipient,
      templateKey: 'email.orders.order-cancelled',
      templateVariables: event.templateVariables,
      context: event.context,
      idempotencyKey: event.idempotencyKey,
    });
  }
}
