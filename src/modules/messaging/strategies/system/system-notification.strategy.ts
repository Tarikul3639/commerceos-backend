import { Injectable } from '@nestjs/common';
import {
  ActivityModule,
  NotificationType,
} from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageStatus } from '../../core/enums/message-status.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { InvalidMessageError } from '../../core/errors/messaging.errors.js';
import type { MessagePayload } from '../../core/interfaces/message-payload.interface.js';
import type { MessageResult } from '../../core/interfaces/message-result.interface.js';
import type { MessagingStrategy } from '../../core/interfaces/messaging-strategy.interface.js';

/**
 * Persists an in-app notification for a resolved staff recipient.
 * Notification remains its own model/table; Message is the delivery audit record.
 */
@Injectable()
export class SystemNotificationStrategy implements MessagingStrategy {
  readonly channel = MessageChannel.SYSTEM;

  constructor(private readonly prisma: PrismaService) {}

  async send(payload: MessagePayload): Promise<MessageResult> {
    const recipientId = payload.recipient.id;
    if (!recipientId) {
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

    const notification = await this.prisma.notification.create({
      data: {
        userId: recipientId,
        title,
        message,
        type: this.resolveNotificationType(payload),
        link: this.getStringMetadata(payload, 'link'),
        entityType: this.resolveEntityType(payload.context?.entityType),
        entityId: payload.context?.entityId,
      },
    });

    return {
      status: MessageStatus.ACCEPTED,
      provider: 'system',
      providerMessageId: notification.id,
      acceptedAt: notification.createdAt,
      metadata: { notificationId: notification.id },
    };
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

  private resolveNotificationType(payload: MessagePayload): NotificationType {
    const explicit = payload.metadata?.notificationType;
    if (
      explicit === NotificationType.SUCCESS ||
      explicit === NotificationType.WARNING ||
      explicit === NotificationType.ERROR
    ) {
      return explicit;
    }

    switch (payload.type) {
      case MessageType.ALERT:
        return NotificationType.WARNING;
      case MessageType.AUTHENTICATION:
        return NotificationType.INFO;
      case MessageType.TRANSACTIONAL:
        return NotificationType.SUCCESS;
      default:
        return NotificationType.INFO;
    }
  }

  private getStringMetadata(
    payload: MessagePayload,
    key: string,
  ): string | undefined {
    const value = payload.metadata?.[key];
    return typeof value === 'string' && value.trim() ? value : undefined;
  }

  private resolveEntityType(value?: string): ActivityModule | undefined {
    if (!value) return undefined;
    const values = Object.values(ActivityModule) as string[];
    return values.includes(value) ? (value as ActivityModule) : undefined;
  }
}
