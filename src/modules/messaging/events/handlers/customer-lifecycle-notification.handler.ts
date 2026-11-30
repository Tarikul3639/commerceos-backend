import { Injectable } from '@nestjs/common';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { CreateMessageService } from '../../services/create-message.service.js';
import type { CustomerLifecycleNotificationEvent } from '../messaging-event.publisher.js';

@Injectable()
export class CustomerLifecycleNotificationHandler {
  constructor(private readonly createMessage: CreateMessageService) {}

  async execute(event: CustomerLifecycleNotificationEvent): Promise<void> {
    await this.createMessage.execute({
      channel: MessageChannel.EMAIL,
      type: MessageType.TRANSACTIONAL,
      recipient: event.recipient,
      templateKey: event.templateKey,
      templateVariables: event.templateVariables,
      context: event.context,
      idempotencyKey: event.idempotencyKey,
    });
  }
}
