import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { MessageChannel } from '../core/enums/message-channel.enum.js';
import { MessageType } from '../core/enums/message-type.enum.js';
import type { MessagePayload } from '../core/interfaces/message-payload.interface.js';

type PreferenceKey =
  | 'ordersInApp'
  | 'ordersEmail'
  | 'returnsInApp'
  | 'returnsEmail'
  | 'inventoryInApp'
  | 'inventoryEmail'
  | 'paymentsInApp'
  | 'paymentsEmail';

@Injectable()
export class MessagePreferenceService {
  constructor(private readonly prisma: PrismaService) {}

  async isEnabled(payload: MessagePayload): Promise<boolean> {
    if (payload.type === MessageType.AUTHENTICATION) return true;
    const category = this.getCategory(payload);
    if (!category) return true;

    const suffix =
      payload.channel === MessageChannel.SYSTEM
        ? 'InApp'
        : payload.channel === MessageChannel.EMAIL
          ? 'Email'
          : null;
    if (!suffix) return true;

    const key = (category + suffix) as PreferenceKey;
    const preferences = await this.prisma.notificationPreferences.findUnique({
      where: { id: 'default' },
    });
    return preferences?.[key] ?? true;
  }

  private getCategory(
    payload: MessagePayload,
  ): 'orders' | 'returns' | 'inventory' | 'payments' | null {
    const raw = payload.context?.entityType ?? payload.metadata?.category;
    if (typeof raw !== 'string') return null;
    const value = raw.toUpperCase();
    if (value.includes('ORDER')) return 'orders';
    if (value.includes('RETURN')) return 'returns';
    if (value.includes('INVENTORY') || value.includes('STOCK'))
      return 'inventory';
    if (value.includes('PAYMENT')) return 'payments';
    return null;
  }
}
