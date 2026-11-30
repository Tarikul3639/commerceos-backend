import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { MessageChannel } from '../core/enums/message-channel.enum.js';
import { MessageType } from '../core/enums/message-type.enum.js';
import { TemplateStatus } from '../core/enums/template-status.enum.js';
import type { MessagePayload } from '../core/interfaces/message-payload.interface.js';
import { getRegisteredTemplate } from '../templates/registry/template.registry.js';

// Notification preference column names combining domain category with delivery channel suffix
type PreferenceKey =
  | 'ordersInApp'
  | 'ordersEmail'
  | 'returnsInApp'
  | 'returnsEmail'
  | 'inventoryInApp'
  | 'inventoryEmail'
  | 'paymentsInApp'
  | 'paymentsEmail';

/**
 * Evaluates channel toggles, template activation states, and notification preferences
 * to determine whether an outbound message is allowed to send.
 */
@Injectable()
export class MessagePreferenceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Checks whether a message payload satisfies channel, template, and preference rules.
   *
   * @param payload - Outbound message payload being evaluated for delivery.
   */
  async isEnabled(payload: MessagePayload): Promise<boolean> {
    if (!(await this.isChannelEnabled(payload.channel))) return false;

    if (
      payload.templateKey &&
      !(await this.isTemplateEnabled(payload.templateKey))
    ) {
      return false;
    }

    // Authentication messages always bypass category-level notification opt-outs
    if (payload.type === MessageType.AUTHENTICATION) return true;
    const category = this.getCategory(payload);
    if (!category) return true;

    // Map supported channels to their corresponding preference field suffix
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

  /**
   * Returns whether a messaging channel is enabled globally (defaults to true if unset).
   *
   * @param channel - Target messaging channel.
   */
  async isChannelEnabled(channel: MessageChannel): Promise<boolean> {
    const setting = await this.prisma.messagingChannelSetting.findUnique({
      where: { channel },
      select: { enabled: true },
    });
    return setting?.enabled ?? true;
  }

  /**
   * Verifies that a template is registered as ACTIVE and not disabled in template settings.
   *
   * @param templateKey - Registry key identifying the message template.
   */
  async isTemplateEnabled(templateKey: string): Promise<boolean> {
    const registered = getRegisteredTemplate(templateKey);
    if (!registered || registered.status !== TemplateStatus.ACTIVE)
      return false;

    const setting = await this.prisma.messagingTemplateSetting.findUnique({
      where: { key: templateKey },
      select: { enabled: true },
    });
    return setting?.enabled ?? true;
  }

  // Infers the domain notification category from context entityType or metadata category
  private getCategory(
    payload: MessagePayload,
  ): 'orders' | 'returns' | 'inventory' | 'payments' | null {
    const raw = payload.context?.entityType ?? payload.metadata?.category;
    if (typeof raw !== 'string') return null;
    const value = raw.toUpperCase();
    if (value.includes('RETURN')) return 'returns';
    if (value.includes('ORDER')) return 'orders';
    if (value.includes('INVENTORY') || value.includes('STOCK'))
      return 'inventory';
    if (value.includes('PAYMENT')) return 'payments';
    return null;
  }
}
