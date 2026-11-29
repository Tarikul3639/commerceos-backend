import { Injectable } from '@nestjs/common';
import { NotificationType } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { RecipientType } from '../../core/enums/recipient-type.enum.js';
import { CreateMessageService } from '../../services/create-message.service.js';
import { CreateNotificationDto } from '../dto/create-notification.dto.js';

@Injectable()
export class CreateNotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createMessage: CreateMessageService,
  ) {}

  /** Queue in-app messages for active staff without blocking the business action. */
  async notifyAdmins(
    notification: Omit<CreateNotificationDto, 'userId'>,
    excludeUserId?: string,
  ): Promise<void> {
    try {
      const recipients = await this.createMessageRecipients(excludeUserId);
      await Promise.allSettled(
        recipients.map(({ id, name, email }) =>
          this.execute({
            ...notification,
            userId: id,
            recipientName: name,
            recipientEmail: email,
            idempotencyKey: notification.idempotencyKey
              ? `${notification.idempotencyKey}:${id}`
              : undefined,
          }),
        ),
      );
    } catch {
      // Notifications must never roll back the originating business operation.
    }
  }

  async execute(
    input: CreateNotificationDto & {
      recipientName?: string;
      recipientEmail?: string;
    },
  ) {
    return this.createMessage.execute({
      channel: MessageChannel.SYSTEM,
      type:
        input.type === NotificationType.ERROR ||
        input.type === NotificationType.WARNING
          ? MessageType.ALERT
          : MessageType.NOTIFICATION,
      recipient: {
        type: RecipientType.USER,
        id: input.userId,
        name: input.recipientName,
        email: input.recipientEmail,
      },
      subject: input.title,
      text: input.message,
      context: {
        entityType: input.entityType,
        entityId: input.entityId,
      },
      metadata: {
        ...(input.link !== undefined && { link: input.link }),
        ...(input.type !== undefined && { notificationType: input.type }),
      },
      idempotencyKey: input.idempotencyKey,
    });
  }

  private async createMessageRecipients(excludeUserId?: string) {
    // Resolve recipients through the messaging application service's database boundary.
    return this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        deletedAt: null,
        role: { in: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { id: true, name: true, email: true },
    });
  }
}
