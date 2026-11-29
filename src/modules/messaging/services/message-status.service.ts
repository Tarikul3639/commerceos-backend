import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { MessageStatus } from '../core/enums/message-status.enum.js';
import type { MessageResult } from '../core/interfaces/message-result.interface.js';
import type { ProviderWebhookEvent } from '../interfaces/provider-webhook.interface.js';

@Injectable()
export class MessageStatusService {
  constructor(private readonly prisma: PrismaService) {}

  markProcessing(messageId: string) {
    return this.prisma.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.PROCESSING,
        nextRetryAt: null,
        lastError: null,
      },
    });
  }

  markAccepted(messageId: string, result: MessageResult) {
    // Do not let a concurrent inbox read/cancel overwrite its terminal state.
    return this.prisma.message.updateMany({
      where: { id: messageId, status: MessageStatus.PROCESSING },
      data: {
        status: result.status,
        provider: result.provider,
        providerMessageId: result.providerMessageId,
        acceptedAt: result.acceptedAt ?? new Date(),
        sentAt: result.status === MessageStatus.SENT ? new Date() : undefined,
        lastError: null,
        failedAt: null,
        nextRetryAt: null,
      },
    });
  }

  markRetrying(messageId: string, error: string, nextRetryAt: Date) {
    return this.prisma.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.RETRYING,
        lastError: error,
        nextRetryAt,
        failedAt: null,
      },
    });
  }

  markFailed(messageId: string, error: string) {
    return this.prisma.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.FAILED,
        lastError: error,
        failedAt: new Date(),
        nextRetryAt: null,
      },
    });
  }

  markDelivered(messageId: string, deliveredAt = new Date()) {
    return this.prisma.message.update({
      where: { id: messageId },
      data: { status: MessageStatus.DELIVERED, deliveredAt },
    });
  }

  markRead(messageId: string, readAt = new Date()) {
    return this.prisma.message.update({
      where: { id: messageId },
      data: { status: MessageStatus.READ, readAt },
    });
  }

  /**
   * Applies a verified provider callback without allowing an older lifecycle
   * state to overwrite a later delivery/read state.
   */
  async updateFromProviderWebhook(
    provider: string,
    event: ProviderWebhookEvent,
  ): Promise<boolean> {
    const message = await this.prisma.message.findFirst({
      where: {
        provider,
        providerMessageId: event.providerMessageId,
      },
      select: { id: true, status: true },
    });
    if (!message) return false;

    const terminal = [MessageStatus.READ, MessageStatus.CANCELLED] as string[];
    if (terminal.includes(message.status)) return false;

    const occurredAt = event.occurredAt ?? new Date();
    const allowedTransitions: Partial<Record<MessageStatus, MessageStatus[]>> =
      {
        [MessageStatus.ACCEPTED]: [
          MessageStatus.SENT,
          MessageStatus.DELIVERED,
          MessageStatus.READ,
          MessageStatus.FAILED,
        ],
        [MessageStatus.SENT]: [
          MessageStatus.DELIVERED,
          MessageStatus.READ,
          MessageStatus.FAILED,
        ],
        [MessageStatus.DELIVERED]: [MessageStatus.READ],
      };
    const currentStatus = message.status as MessageStatus;
    if (!allowedTransitions[currentStatus]?.includes(event.status)) {
      return false;
    }

    await this.prisma.message.updateMany({
      where: { id: message.id, status: currentStatus },
      data: {
        status: event.status,
        sentAt: event.status === MessageStatus.SENT ? occurredAt : undefined,
        deliveredAt:
          event.status === MessageStatus.DELIVERED ? occurredAt : undefined,
        readAt: event.status === MessageStatus.READ ? occurredAt : undefined,
        failedAt:
          event.status === MessageStatus.FAILED ? occurredAt : undefined,
        lastError:
          event.status === MessageStatus.FAILED
            ? (event.error ?? 'Provider reported message delivery failure.')
            : undefined,
      },
    });
    return true;
  }
}
