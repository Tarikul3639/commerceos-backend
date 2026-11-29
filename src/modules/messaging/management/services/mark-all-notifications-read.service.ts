import { Injectable } from '@nestjs/common';
import { MessageChannel } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { MessageStatus } from '../../core/enums/message-status.enum.js';
import { RecipientType } from '../../core/enums/recipient-type.enum.js';

@Injectable()
export class MarkAllNotificationsReadService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string) {
    const result = await this.prisma.message.updateMany({
      where: {
        channel: MessageChannel.SYSTEM,
        recipientType: RecipientType.USER,
        recipientId: userId,
        deletedAt: null,
        status: { not: MessageStatus.READ },
      },
      data: { status: MessageStatus.READ, readAt: new Date() },
    });
    return { updatedCount: result.count };
  }
}
