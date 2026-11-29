import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetMessageByIdService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(id: string) {
    const message = await this.prisma.message.findUnique({
      where: { id },
      select: {
        id: true,
        channel: true,
        type: true,
        status: true,
        priority: true,
        recipientType: true,
        recipientName: true,
        recipientEmail: true,
        recipientPhone: true,
        recipientExternalId: true,
        templateKey: true,
        subject: true,
        preview: true,
        provider: true,
        providerMessageId: true,
        attemptCount: true,
        maxAttempts: true,
        scheduledAt: true,
        nextRetryAt: true,
        acceptedAt: true,
        sentAt: true,
        deliveredAt: true,
        readAt: true,
        failedAt: true,
        lastError: true,
        entityType: true,
        entityId: true,
        createdAt: true,
        updatedAt: true,
        attempts: {
          orderBy: { attemptNumber: 'asc' },
          select: {
            id: true,
            attemptNumber: true,
            status: true,
            provider: true,
            providerMessageId: true,
            errorCode: true,
            errorMessage: true,
            retryable: true,
            startedAt: true,
            finishedAt: true,
            retryAt: true,
          },
        },
        triggeredBy: { select: { id: true, name: true, email: true } },
      },
    });
    if (!message) throw new NotFoundException('Message not found');
    return message;
  }
}
