import { Injectable } from '@nestjs/common';
import {
  MessageChannel,
  MessageStatus,
} from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class MarkAllNotificationsReadService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const unread = await tx.notification.findMany({
        where: { userId, isRead: false },
        select: { id: true },
      });
      if (!unread.length) return { updatedCount: 0 };

      const ids = unread.map(({ id }) => id);
      const result = await tx.notification.updateMany({
        where: { userId, id: { in: ids }, isRead: false },
        data: { isRead: true },
      });
      await tx.message.updateMany({
        where: {
          channel: MessageChannel.SYSTEM,
          provider: 'system',
          providerMessageId: { in: ids },
          status: {
            in: [
              MessageStatus.ACCEPTED,
              MessageStatus.SENT,
              MessageStatus.DELIVERED,
            ],
          },
        },
        data: { status: MessageStatus.READ, readAt: new Date() },
      });
      return { updatedCount: result.count };
    });
  }
}
