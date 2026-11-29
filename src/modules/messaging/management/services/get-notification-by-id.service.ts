import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageChannel } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { RecipientType } from '../../core/enums/recipient-type.enum.js';
import { mapMessageToNotification } from './notification.mapper.js';

@Injectable()
export class GetNotificationByIdService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(id: string, userId: string) {
    const message = await this.prisma.message.findFirst({
      where: {
        id,
        channel: MessageChannel.SYSTEM,
        recipientType: RecipientType.USER,
        recipientId: userId,
        deletedAt: null,
      },
    });
    if (!message) throw new NotFoundException('Notification not found');
    return mapMessageToNotification(message);
  }
}
