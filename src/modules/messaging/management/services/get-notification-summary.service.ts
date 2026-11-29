import { Injectable } from '@nestjs/common';
import { MessageChannel } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { MessageStatus } from '../../core/enums/message-status.enum.js';
import { RecipientType } from '../../core/enums/recipient-type.enum.js';

@Injectable()
export class GetNotificationSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string) {
    const where = {
      channel: MessageChannel.SYSTEM,
      recipientType: RecipientType.USER,
      recipientId: userId,
      deletedAt: null,
    };
    const [total, unread, read] = await Promise.all([
      this.prisma.message.count({ where }),
      this.prisma.message.count({
        where: { ...where, status: { not: MessageStatus.READ } },
      }),
      this.prisma.message.count({
        where: { ...where, status: MessageStatus.READ },
      }),
    ]);
    return { total, unread, read };
  }
}
