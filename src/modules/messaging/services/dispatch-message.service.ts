import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { DeliveryError } from '../core/errors/delivery.errors.js';
import {
  InvalidMessageError,
  MessageNotFoundError,
} from '../core/errors/messaging.errors.js';
import { MESSAGING_DEFAULTS } from '../core/constants/messaging.constants.js';
import { MessageChannel } from '../core/enums/message-channel.enum.js';
import { MessagePriority } from '../core/enums/message-priority.enum.js';
import { MessageStatus } from '../core/enums/message-status.enum.js';
import { MessageType } from '../core/enums/message-type.enum.js';
import { RecipientType } from '../core/enums/recipient-type.enum.js';
import type { MessagePayload } from '../core/interfaces/message-payload.interface.js';
import { MessagingStrategyFactory } from '../strategies/messaging-strategy.factory.js';
import { MessageStatusService } from './message-status.service.js';
import { MessagePreferenceService } from './message-preference.service.js';
import { isPasswordResetMessageExpired } from '../core/utils/password-reset-message.util.js';
import { isTemplateKey } from '../templates/registry/template.registry.js';
import type { TemplateKey } from '../templates/registry/template.registry.js';

/**
 * Claims queued or pending messages, executes channel-specific delivery strategies,
 * records attempt telemetry, and schedules exponential retries on transient failures.
 */
@Injectable()
export class DispatchMessageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly strategyFactory: MessagingStrategyFactory,
    private readonly messageStatus: MessageStatusService,
    private readonly preferences: MessagePreferenceService,
  ) {}

  /**
   * Processes a single message delivery attempt for the specified message ID.
   *
   * @param messageId - Target message identifier to dispatch.
   */
  async execute(messageId: string) {
    // Load the message and exit early if it does not exist or has already reached a terminal state
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!message) throw new MessageNotFoundError(messageId);
    const terminalStatuses: string[] = [
      MessageStatus.ACCEPTED,
      MessageStatus.SENT,
      MessageStatus.DELIVERED,
      MessageStatus.READ,
      MessageStatus.CANCELLED,
    ];
    if (terminalStatuses.includes(message.status)) return message;

    const templateKey = message.templateKey ?? undefined;
    if (templateKey && !isTemplateKey(templateKey)) {
      throw new InvalidMessageError(
        'The persisted message references an unknown template.',
        {
          messageId,
          templateKey,
        },
      );
    }

    // Never deliver a password-reset link after its original token has expired.
    if (isPasswordResetMessageExpired(message.templateKey, message.context)) {
      await this.prisma.message.updateMany({
        where: { id: messageId, status: message.status },
        data: {
          status: MessageStatus.CANCELLED,
          lastError:
            'Password reset link expired before delivery. Ask the user to request a new reset link.',
        },
      });
      return this.prisma.message.findUniqueOrThrow({
        where: { id: messageId },
      });
    }

    // Cancel delivery if the target channel or template is currently disabled in settings
    const channelEnabled = await this.preferences.isChannelEnabled(
      message.channel as MessageChannel,
    );
    const templateEnabled =
      !message.templateKey ||
      this.preferences.isTemplateEnabled(message.templateKey);
    if (!channelEnabled || !templateEnabled) {
      await this.prisma.message.updateMany({
        where: { id: messageId, status: message.status },
        data: {
          status: MessageStatus.CANCELLED,
          lastError: !channelEnabled
            ? 'Delivery channel is disabled in Messaging Settings.'
            : 'Message template is disabled in Messaging Settings.',
        },
      });
      return this.prisma.message.findUniqueOrThrow({
        where: { id: messageId },
      });
    }

    // Enforce retry attempt limits and hold messages scheduled for a future timestamp
    if (message.attemptCount >= message.maxAttempts) {
      throw new InvalidMessageError(
        'The message has exhausted its delivery attempts.',
        {
          messageId,
        },
      );
    }
    if (message.scheduledAt && message.scheduledAt > new Date()) return message;

    // Atomically claim the message for PROCESSING and create a corresponding attempt record
    const attemptNumber = message.attemptCount + 1;
    const attempt = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.message.updateMany({
        where: {
          id: messageId,
          status: message.status,
          attemptCount: message.attemptCount,
        },
        data: {
          status: MessageStatus.PROCESSING,
          attemptCount: { increment: 1 },
          nextRetryAt: null,
          lastError: null,
        },
      });
      if (claimed.count === 0) return null;
      return tx.messageAttempt.create({
        data: { messageId, attemptNumber, status: MessageStatus.PROCESSING },
      });
    });
    if (!attempt)
      return this.prisma.message.findUniqueOrThrow({
        where: { id: messageId },
      });

    // Reconstruct the normalized delivery payload from the persisted message record
    const payload: MessagePayload = {
      channel: message.channel as MessageChannel,
      type: message.type as MessageType,
      priority: message.priority as MessagePriority,
      recipient: {
        type: message.recipientType as RecipientType,
        id: message.recipientId ?? undefined,
        name: message.recipientName ?? undefined,
        email: message.recipientEmail ?? undefined,
        phone: message.recipientPhone ?? undefined,
        externalId: message.recipientExternalId ?? undefined,
      },
      templateKey: templateKey as TemplateKey | undefined,
      templateVariables: (message.templateVariables ??
        undefined) as MessagePayload['templateVariables'],
      subject: message.subject ?? undefined,
      text: message.text ?? undefined,
      html: message.html ?? undefined,
      idempotencyKey: message.idempotencyKey ?? undefined,
      scheduledAt: message.scheduledAt ?? undefined,
      context: (message.context ?? undefined) as MessagePayload['context'],
      metadata: (message.metadata ?? undefined) as
        Record<string, unknown> | undefined,
    };

    try {
      // Send via the channel provider strategy and record attempt completion alongside message status
      const result = await this.strategyFactory
        .get(payload.channel)
        .send(payload);
      await this.prisma.$transaction([
        this.prisma.messageAttempt.update({
          where: { id: attempt.id },
          data: {
            status: result.status,
            provider: result.provider,
            providerMessageId: result.providerMessageId,
            finishedAt: new Date(),
            response: result.metadata
              ? (JSON.parse(
                  JSON.stringify(result.metadata),
                ) as Prisma.InputJsonValue)
              : undefined,
          },
        }),
        this.messageStatus.markAccepted(messageId, result),
      ]);
    } catch (error: unknown) {
      // Compute exponential backoff delay (capped at maxRetryDelayMs) for retryable failures
      const retryable = error instanceof DeliveryError && error.retryable;
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Unknown message delivery failure.';
      const retryDelay =
        error instanceof DeliveryError && error.retryAfterMs
          ? error.retryAfterMs
          : Math.min(
              MESSAGING_DEFAULTS.retryDelayMs * 2 ** (attemptNumber - 1),
              MESSAGING_DEFAULTS.maxRetryDelayMs,
            );
      const nextRetryAt = new Date(Date.now() + retryDelay);
      const shouldRetry = retryable && attemptNumber < message.maxAttempts;

      // Persist failed attempt details and transition message to RETRYING or FAILED
      await this.prisma.$transaction([
        this.prisma.messageAttempt.update({
          where: { id: attempt.id },
          data: {
            status: shouldRetry ? MessageStatus.RETRYING : MessageStatus.FAILED,
            errorCode:
              error instanceof DeliveryError
                ? error.code
                : 'MESSAGE_DELIVERY_FAILED',
            errorMessage,
            retryable,
            finishedAt: new Date(),
            retryAt: shouldRetry ? nextRetryAt : null,
          },
        }),
        shouldRetry
          ? this.messageStatus.markRetrying(
              messageId,
              errorMessage,
              nextRetryAt,
            )
          : this.messageStatus.markFailed(messageId, errorMessage),
      ]);
    }

    return this.prisma.message.findUniqueOrThrow({ where: { id: messageId } });
  }
}
