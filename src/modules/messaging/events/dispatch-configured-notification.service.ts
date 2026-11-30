import { Injectable, Logger } from '@nestjs/common';
import { MessageChannel } from '../core/enums/message-channel.enum.js';
import { MessageChannel as PrismaMessageChannel } from '../../../infrastructure/database/generated/prisma/enums.js';
import { MessageType } from '../core/enums/message-type.enum.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateMessageService } from '../services/create-message.service.js';
import type { MessagingNotificationEvent } from './messaging-event.publisher.js';
import {
  NOTIFICATION_EVENT_CONFIG,
  type NotificationEventKey,
} from './notification-event.config.js';

/**
 * Fans a single business notification event out to all administrator-selected
 * and globally enabled messaging channels.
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

  /**
   * Resolves enabled channels and templates for a notification event and dispatches
   * independent message creation calls without failing the fan-out on single-channel errors.
   *
   * @param eventKey - Configured business notification event identifier.
   * @param event - Event payload containing recipient, template variables, context, and base idempotency key.
   * @param type - Message classification defaulting to transactional.
   */
  async execute(
    eventKey: NotificationEventKey,
    event: MessagingNotificationEvent,
    type: MessageType = MessageType.TRANSACTIONAL,
  ): Promise<void> {
    // Look up static template bindings for the event; warn and exit if unconfigured
    const config = NOTIFICATION_EVENT_CONFIG.find(
      (item) => item.eventKey === eventKey,
    );
    if (!config) {
      this.logger.warn(
        'No notification route configuration exists for event ' + eventKey,
      );
      return;
    }

    // Load admin-configured channels for the event, falling back to EMAIL by default
    const saved = await this.prisma.messagingEventSetting.findUnique({
      where: { eventKey },
      select: { channels: true },
    });
    const selected: PrismaMessageChannel[] = saved?.channels ?? [
      PrismaMessageChannel.EMAIL,
    ];

    // Filter out channels explicitly disabled globally (missing settings default to enabled)
    const globalSettings = await this.prisma.messagingChannelSetting.findMany({
      where: { channel: { in: selected } },
      select: { channel: true, enabled: true },
    });
    const disabledChannels = new Set(
      globalSettings
        .filter((setting) => !setting.enabled)
        .map((setting) => setting.channel),
    );
    const enabledSelected = selected.filter(
      (channel) => !disabledChannels.has(channel),
    );

    // Build per-channel delivery descriptors with channel-scoped idempotency keys for non-email channels
    const deliveries = enabledSelected.flatMap((channel) => {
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

    // Dispatch across all target channels concurrently so a single failure does not block others
    const results = await Promise.allSettled(
      deliveries.map((delivery) =>
        this.createMessage.execute({
          channel: delivery.channel,
          type,
          recipient: event.recipient,
          templateKey: delivery.templateKey,
          templateVariables: event.templateVariables,
          context: event.context,
          idempotencyKey: delivery.idempotencyKey,
        }),
      ),
    );

    // Log any rejected channel deliveries with stack traces or stringified errors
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
