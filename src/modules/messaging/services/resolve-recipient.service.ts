import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { RecipientResolutionError } from '../core/errors/messaging.errors.js';
import { MessageChannel } from '../core/enums/message-channel.enum.js';
import { RecipientType } from '../core/enums/recipient-type.enum.js';
import type { MessageRecipient } from '../core/interfaces/recipient.interface.js';

@Injectable()
export class ResolveRecipientService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(
    recipient: MessageRecipient,
    channel: MessageChannel,
  ): Promise<MessageRecipient> {
    let resolved = { ...recipient };

    if (
      recipient.id &&
      (recipient.type === RecipientType.USER ||
        recipient.type === RecipientType.ADMIN)
    ) {
      const user = await this.prisma.user.findUnique({
        where: { id: recipient.id },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          deletedAt: true,
        },
      });
      if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
        throw new RecipientResolutionError(
          'The requested user recipient is unavailable.',
          { recipientId: recipient.id },
        );
      }
      resolved = {
        ...resolved,
        id: user.id,
        name: recipient.name ?? user.name,
        email: recipient.email ?? user.email,
        phone: recipient.phone ?? user.phone ?? undefined,
      };
    } else if (recipient.id && recipient.type === RecipientType.CUSTOMER) {
      const customer = await this.prisma.customer.findUnique({
        where: { id: recipient.id },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          deletedAt: true,
        },
      });
      if (!customer || customer.status !== 'ACTIVE' || customer.deletedAt) {
        throw new RecipientResolutionError(
          'The requested customer recipient is unavailable.',
          { recipientId: recipient.id },
        );
      }
      resolved = {
        ...resolved,
        id: customer.id,
        name: recipient.name ?? customer.name,
        email: recipient.email ?? customer.email,
        phone: recipient.phone ?? customer.phone ?? undefined,
      };
    }

    if (channel === MessageChannel.EMAIL && !resolved.email?.trim()) {
      throw new RecipientResolutionError(
        'An email address is required for EMAIL.',
        { recipientId: recipient.id },
      );
    }
    if (
      (channel === MessageChannel.SMS || channel === MessageChannel.WHATSAPP) &&
      !resolved.phone?.trim()
    ) {
      throw new RecipientResolutionError(
        'A phone number is required for this channel.',
        { channel, recipientId: recipient.id },
      );
    }
    if (channel === MessageChannel.TELEGRAM && !resolved.externalId?.trim()) {
      throw new RecipientResolutionError(
        'A Telegram chat identifier is required.',
        { recipientId: recipient.id },
      );
    }
    if (
      channel === MessageChannel.SYSTEM &&
      (!resolved.id ||
        (resolved.type !== RecipientType.USER &&
          resolved.type !== RecipientType.ADMIN))
    ) {
      throw new RecipientResolutionError(
        'System notifications require a staff user recipient.',
        { recipientId: recipient.id },
      );
    }
    return resolved;
  }
}
