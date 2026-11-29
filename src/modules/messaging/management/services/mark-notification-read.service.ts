import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageChannel } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { MessageStatus } from '../../core/enums/message-status.enum.js';
import { RecipientType } from '../../core/enums/recipient-type.enum.js';
import { mapMessageToNotification } from './notification.mapper.js';

@Injectable()
export class MarkNotificationReadService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(id: string, userId: string) {
    const where = {
      id,
      channel: MessageChannel.SYSTEM,
      recipientType: RecipientType.USER,
      recipientId: userId,
      deletedAt: null,
    };
    const message = await this.prisma.message.findFirst({ where });
    if (!message) throw new NotFoundException('Notification not found');

    if (message.status !== 'READ') {
      await this.prisma.message.updateMany({
        where: { ...where, status: { not: MessageStatus.READ } },
        data: { status: MessageStatus.READ, readAt: new Date() },
      });
    }

    const updated = await this.prisma.message.findFirst({ where });
    if (!updated) throw new NotFoundException('Notification not found');
    return mapMessageToNotification(updated);
  }
}
