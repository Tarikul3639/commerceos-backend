import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageChannel } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { RecipientType } from '../../core/enums/recipient-type.enum.js';

@Injectable()
export class DeleteNotificationService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(id: string, userId: string): Promise<void> {
    const result = await this.prisma.message.updateMany({
      where: {
        id,
        channel: MessageChannel.SYSTEM,
        recipientType: RecipientType.USER,
        recipientId: userId,
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });
    if (!result.count) throw new NotFoundException('Notification not found');
  }
}
