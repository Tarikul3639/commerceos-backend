import { Injectable } from '@nestjs/common';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { CreateMessageService } from '../../services/create-message.service.js';
import type { OrderUpdatedEvent } from '../messaging-event.publisher.js';

const STATUS_TEMPLATES: Record<string, string | undefined> = {
  PROCESSING: 'email.orders.order-processing',
  SHIPPED: 'email.orders.order-shipped',
  DELIVERED: 'email.orders.order-delivered',
};

@Injectable()
export class OrderUpdatedHandler {
  constructor(private readonly createMessage: CreateMessageService) {}

  async execute(event: OrderUpdatedEvent): Promise<void> {
    const templateKey = STATUS_TEMPLATES[event.status];
    if (!templateKey) return;

    await this.createMessage.execute({
      channel: MessageChannel.EMAIL,
      type: MessageType.TRANSACTIONAL,
      recipient: event.recipient,
      templateKey,
      templateVariables: event.templateVariables,
      context: event.context,
      idempotencyKey: event.idempotencyKey,
    });
  }
}
