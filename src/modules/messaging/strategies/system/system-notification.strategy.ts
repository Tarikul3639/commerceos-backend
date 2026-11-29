import { Injectable } from '@nestjs/common';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageStatus } from '../../core/enums/message-status.enum.js';
import { InvalidMessageError } from '../../core/errors/messaging.errors.js';
import type { MessagePayload } from '../../core/interfaces/message-payload.interface.js';
import type { MessageResult } from '../../core/interfaces/message-result.interface.js';
import type { MessagingStrategy } from '../../core/interfaces/messaging-strategy.interface.js';

/** Accepts an already-persisted SYSTEM message as an in-app inbox item. */
@Injectable()
export class SystemNotificationStrategy implements MessagingStrategy {
  readonly channel = MessageChannel.SYSTEM;

  send(payload: MessagePayload): Promise<MessageResult> {
    if (!payload.recipient.id) {
      throw new InvalidMessageError(
        'A staff user is required for an in-app notification.',
      );
    }

    const title = payload.subject?.trim();
    const message = this.getMessageBody(payload);
    if (!title || !message) {
      throw new InvalidMessageError(
        'An in-app notification requires a title and a text or HTML body.',
      );
    }

    return Promise.resolve({
      status: MessageStatus.ACCEPTED,
      provider: 'system',
      acceptedAt: new Date(),
    });
  }

  private getMessageBody(payload: MessagePayload): string {
    const body = payload.text ?? payload.html ?? '';
    return body
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
}
