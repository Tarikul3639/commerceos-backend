import { Injectable, NotFoundException } from '@nestjs/common';
import {
  MessageChannel,
  MessageStatus,
} from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class MarkNotificationReadService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(id: string, userId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!notification) throw new NotFoundException('Notification not found');

    const now = new Date();
    const updated = await this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    // The System strategy stores the Notification ID as the provider message ID.
    // Keep the independent Message audit row's lifecycle in sync without an FK.
    await this.prisma.message.updateMany({
      where: {
        channel: MessageChannel.SYSTEM,
        provider: 'system',
        providerMessageId: id,
        status: {
          in: [
            MessageStatus.ACCEPTED,
            MessageStatus.SENT,
            MessageStatus.DELIVERED,
          ],
        },
      },
      data: { status: MessageStatus.READ, readAt: now },
    });
    return updated;
  }
}
