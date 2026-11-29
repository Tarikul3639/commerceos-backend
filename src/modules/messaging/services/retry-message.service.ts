import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import {
  InvalidMessageError,
  MessageNotFoundError,
} from '../core/errors/messaging.errors.js';
import { MessageStatus as PrismaMessageStatus } from '../../../infrastructure/database/generated/prisma/client.js';
import { DispatchMessageService } from './dispatch-message.service.js';

@Injectable()
export class RetryMessageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dispatchMessage: DispatchMessageService,
  ) {}

  async execute(messageId: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { attempts: { orderBy: { attemptNumber: 'desc' }, take: 1 } },
    });
    if (!message) throw new MessageNotFoundError(messageId);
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
    return this.dispatchMessage.execute(messageId);
  }
}
