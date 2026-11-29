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

@Injectable()
export class DispatchMessageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly strategyFactory: MessagingStrategyFactory,
    private readonly messageStatus: MessageStatusService,
  ) {}

  async execute(messageId: string) {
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
    if (message.attemptCount >= message.maxAttempts)
      throw new InvalidMessageError(
        'The message has exhausted its delivery attempts.',
        { messageId },
      );
    if (message.scheduledAt && message.scheduledAt > new Date()) return message;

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
      templateKey: message.templateKey ?? undefined,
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
