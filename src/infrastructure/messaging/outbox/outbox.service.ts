import { Injectable, Logger } from '@nestjs/common';
import {
  MessageChannel,
  MessageStatus,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { MessagingQueue } from '../queue/messaging.queue.js';

/**
 * The Message table is the durable outbox for outbound delivery.
 * A message is committed before it is published to Redis, so Redis outages
 * never lose a message; the poller will publish it on a later pass.
 */
@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly messagingQueue: MessagingQueue,
  ) {}

  async enqueuePendingMessages(batchSize = 100): Promise<number> {
    const now = new Date();
    const messages = await this.prisma.message.findMany({
      where: {
        channel: {
          in: [
            MessageChannel.SYSTEM,
            MessageChannel.EMAIL,
            MessageChannel.WHATSAPP,
          ],
        },
        OR: [
          {
            status: MessageStatus.PENDING,
            OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
          },
          {
            status: MessageStatus.QUEUED,
            OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
          },
          {
            status: MessageStatus.RETRYING,
            OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
          },
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: batchSize,
      select: { id: true },
    });

    let enqueued = 0;
    for (const message of messages) {
      try {
        await this.messagingQueue.enqueueMessage(message.id);
        enqueued += 1;
      } catch (error: unknown) {
        this.logger.error(
          `Could not enqueue message ${message.id}; it will be retried by the next outbox scan.`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }

    return enqueued;
  }
}
