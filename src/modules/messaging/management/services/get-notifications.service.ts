import { Injectable } from '@nestjs/common';
import { MessageChannel } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { MessageStatus } from '../../core/enums/message-status.enum.js';
import { RecipientType } from '../../core/enums/recipient-type.enum.js';
import { NotificationQueryDto } from '../dto/notification-query.dto.js';
import { mapMessageToNotification } from './notification.mapper.js';

@Injectable()
export class GetNotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string, query: NotificationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = {
      channel: MessageChannel.SYSTEM,
      recipientType: RecipientType.USER,
      recipientId: userId,
      deletedAt: null,
      ...(query.isRead !== undefined && {
        status:
          query.isRead === 'true'
            ? MessageStatus.READ
            : { not: MessageStatus.READ },
      }),
    };
    const inboxWhere = {
      channel: MessageChannel.SYSTEM,
      recipientType: RecipientType.USER,
      recipientId: userId,
      deletedAt: null,
    };

    const [messages, total, unreadCount] = await this.prisma.$transaction([
      this.prisma.message.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.message.count({ where }),
      this.prisma.message.count({
        where: { ...inboxWhere, status: { not: MessageStatus.READ } },
      }),
    ]);
    const totalPages = Math.ceil(total / limit);

    return {
      data: messages.map(mapMessageToNotification),
      meta: {
        page,
        limit,
        total,
        totalPages,
        unreadCount,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }
}
