import { Injectable, Logger } from '@nestjs/common';
import { MessageChannel } from '../core/enums/message-channel.enum.js';
import { RecipientType } from '../core/enums/recipient-type.enum.js';
import { MessageChannel as PrismaMessageChannel } from '../../../infrastructure/database/generated/prisma/enums.js';
import { MessageType } from '../core/enums/message-type.enum.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateMessageService } from '../services/create-message.service.js';
import {
  MessageChannelDisabledError,
  MessagePreferenceDisabledError,
} from '../core/errors/messaging.errors.js';
import type { MessagePayload } from '../core/interfaces/message-payload.interface.js';
import type { MessagingNotificationEvent } from './messaging-event.publisher.js';
import {
  NOTIFICATION_EVENT_CONFIG,
  type NotificationEventKey,
} from './notification-event.config.js';

/**
 * Fans a business notification event out to administrator-selected channels.
 * Disabled or opted-out deliveries are persisted as CANCELLED messages with
 * an explicit reason so administrators can see why no delivery was attempted.
 */
@Injectable()
export class DispatchConfiguredNotificationService {
  private readonly logger = new Logger(
    DispatchConfiguredNotificationService.name,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly createMessage: CreateMessageService,
  ) {}

  async executeForStaff(
    eventKey: NotificationEventKey,
    event: MessagingNotificationEvent,
    type: MessageType = MessageType.NOTIFICATION,
  ): Promise<void> {
    const config = NOTIFICATION_EVENT_CONFIG.find(
      (item) => item.eventKey === eventKey,
    );
    if (!config) {
      this.logger.warn(
        'No staff notification route exists for event ' + eventKey,
      );
      return;
    }

    const [saved, staff] = await Promise.all([
      this.prisma.messagingEventSetting.findUnique({
        where: { eventKey },
        select: { channels: true },
      }),
      this.prisma.user.findMany({
        where: { status: 'ACTIVE', deletedAt: null },
        select: { id: true, name: true, email: true, phone: true },
      }),
    ]);

    if (!staff.length) {
      this.logger.warn('No active staff recipients found for ' + eventKey);
      return;
    }

    const selected: PrismaMessageChannel[] = saved?.channels ?? [
      PrismaMessageChannel.EMAIL,
    ];
    const deliveries = selected.flatMap((channel) => {
      const templateKey =
        config.templates[channel as unknown as keyof typeof config.templates];
      if (!templateKey) return [];
      return [{ channel: channel as unknown as MessageChannel, templateKey }];
    });

    const results = await Promise.allSettled(
      staff.flatMap((user) =>
        deliveries.map(async (delivery) => {
          const payload: MessagePayload = {
            channel: delivery.channel,
            type,
            recipient: {
              type: RecipientType.USER,
              id: user.id,
              name: user.name,
              email: user.email,
              phone: user.phone ?? undefined,
            },
            templateKey: delivery.templateKey,
            templateVariables: event.templateVariables,
            context: event.context,
            idempotencyKey:
              event.idempotencyKey +
              ':staff:' +
              user.id +
              ':' +
              delivery.channel,
          };

          try {
            return await this.createMessage.execute(payload);
          } catch (error: unknown) {
            if (error instanceof MessageChannelDisabledError) {
              return this.createMessage.execute(payload, {
                suppressedReason:
                  delivery.channel +
                  ' delivery was not sent because this channel is disabled in Messaging Settings.',
              });
            }
            if (error instanceof MessagePreferenceDisabledError) {
              return this.createMessage.execute(payload, {
                suppressedReason:
                  delivery.channel +
                  ' delivery was not sent because the recipient has disabled this notification channel or category in notification preferences.',
              });
            }
            throw error;
          }
        }),
      ),
    );

    results.forEach((result) => {
      if (result.status === 'rejected') {
        this.logger.error(
          'Staff notification delivery failed for ' + eventKey,
          result.reason instanceof Error
            ? result.reason.stack
            : String(result.reason),
        );
      }
    });
  }

  async execute(
    eventKey: NotificationEventKey,
    event: MessagingNotificationEvent,
    type: MessageType = MessageType.TRANSACTIONAL,
  ): Promise<void> {
    const config = NOTIFICATION_EVENT_CONFIG.find(
      (item) => item.eventKey === eventKey,
    );
    if (!config) {
      this.logger.warn(
        'No notification route configuration exists for event ' + eventKey,
      );
      return;
    }

    const saved = await this.prisma.messagingEventSetting.findUnique({
      where: { eventKey },
      select: { channels: true },
    });
    const selected: PrismaMessageChannel[] = saved?.channels ?? [
      PrismaMessageChannel.EMAIL,
    ];

    const deliveries = selected.flatMap((channel) => {
      const templateKey =
        config.templates[channel as unknown as keyof typeof config.templates];
      if (!templateKey) return [];
      return [
        {
          channel: channel as unknown as MessageChannel,
          templateKey,
          idempotencyKey:
            channel === PrismaMessageChannel.EMAIL
              ? event.idempotencyKey
              : event.idempotencyKey + ':' + channel,
        },
      ];
    });

    const results = await Promise.allSettled(
      deliveries.map(async (delivery) => {
        const payload: MessagePayload = {
          channel: delivery.channel,
          type,
          recipient: event.recipient,
          templateKey: delivery.templateKey,
          templateVariables: event.templateVariables,
          context: event.context,
          idempotencyKey: delivery.idempotencyKey,
        };

        try {
          return await this.createMessage.execute(payload);
        } catch (error: unknown) {
          if (error instanceof MessageChannelDisabledError) {
            return this.createMessage.execute(payload, {
              suppressedReason:
                delivery.channel +
                ' delivery was not sent because this channel is disabled in Messaging Settings.',
            });
          }
          if (error instanceof MessagePreferenceDisabledError) {
            return this.createMessage.execute(payload, {
              suppressedReason:
                delivery.channel +
                ' delivery was not sent because the recipient has disabled this notification channel or category in notification preferences.',
            });
          }
          throw error;
        }
      }),
    );

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        this.logger.error(
          'Notification delivery failed for ' +
            eventKey +
            ' via ' +
            deliveries[index].channel,
          result.reason instanceof Error
            ? result.reason.stack
            : String(result.reason),
        );
      }
    });
  }
}
