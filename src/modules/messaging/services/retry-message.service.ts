import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import {
  InvalidMessageError,
  MessageNotFoundError,
} from '../core/errors/messaging.errors.js';
import { MessageStatus as PrismaMessageStatus } from '../../../infrastructure/database/generated/prisma/client.js';
import { isPasswordResetMessageExpired } from '../core/utils/password-reset-message.util.js';

/**
 * Schedules an eligible retry by returning the message to the durable outbox.
 * The outbox poller will publish it to BullMQ when Redis is available.
 */
@Injectable()
export class RetryMessageService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(messageId: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: {
        attempts: { orderBy: { attemptNumber: 'desc' }, take: 1 },
      },
    });

    if (!message) throw new MessageNotFoundError(messageId);

    if (isPasswordResetMessageExpired(message.templateKey, message.context)) {
      throw new InvalidMessageError(
        'The password reset link has expired. Ask the user to request a new reset link.',
        { messageId },
      );
    }

    if (
      message.status !== PrismaMessageStatus.RETRYING &&
      message.status !== PrismaMessageStatus.FAILED
    ) {
      throw new InvalidMessageError(
        'Only failed or retrying messages can be retried.',
        { messageId, status: message.status },
      );
    }

    if (message.attemptCount >= message.maxAttempts) {
      throw new InvalidMessageError(
        'The message has exhausted its delivery attempts.',
        { messageId },
      );
    }

    if (message.nextRetryAt && message.nextRetryAt > new Date()) {
      throw new InvalidMessageError(
        'The next retry time has not been reached.',
        { messageId, nextRetryAt: message.nextRetryAt.toISOString() },
      );
    }

    if (
      message.status === PrismaMessageStatus.FAILED &&
      message.attempts[0] &&
      !message.attempts[0].retryable
    ) {
      throw new InvalidMessageError(
        'The latest delivery failure is not retryable.',
        { messageId },
      );
    }

    // Move FAILED back into the outbox. A conditional update prevents
    // concurrent retry requests from overwriting a newer message state.
    if (message.status === PrismaMessageStatus.FAILED) {
      const updated = await this.prisma.message.updateMany({
        where: {
          id: messageId,
          status: PrismaMessageStatus.FAILED,
          attemptCount: message.attemptCount,
        },
        data: {
          status: PrismaMessageStatus.RETRYING,
          nextRetryAt: null,
          failedAt: null,
        },
      });

      if (updated.count === 0) {
        const latest = await this.prisma.message.findUniqueOrThrow({
          where: { id: messageId },
        });

        if (latest.status !== PrismaMessageStatus.RETRYING) {
          throw new InvalidMessageError(
            'The message state changed before the retry could be scheduled.',
            { messageId, status: latest.status },
          );
        }

        return latest;
      }
    }

    // RETRYING is a durable outbox state. The poller will enqueue it
    // on its next scan, including after a Redis outage.
    return this.prisma.message.findUniqueOrThrow({
      where: { id: messageId },
    });
  }
}
