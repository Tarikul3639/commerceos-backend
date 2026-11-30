import { describe, expect, it, vi } from 'vitest';
import { MessageChannel } from '../core/enums/message-channel.enum.js';
import { MessageType } from '../core/enums/message-type.enum.js';
import { RecipientType } from '../core/enums/recipient-type.enum.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateMessageService } from '../services/create-message.service.js';
import type { MessagingNotificationEvent } from './messaging-event.publisher.js';
import { DispatchConfiguredNotificationService } from './dispatch-configured-notification.service.js';

describe('DispatchConfiguredNotificationService', () => {
  const event: MessagingNotificationEvent = {
    recipient: {
      type: RecipientType.CUSTOMER,
      id: 'customer-1',
      email: 'customer@example.com',
      phone: '+8801700000000',
    },
    templateVariables: {
      appName: 'CommerceOS',
      customerName: 'Test Customer',
      orderNumber: 'ORD-1',
      total: '৳1,000',
    },
    idempotencyKey: 'order-created:order-1',
  };

  it('dispatches each selected channel with its template and idempotency key', async () => {
    const prisma = {
      messagingEventSetting: {
        findUnique: vi.fn().mockResolvedValue({
          channels: [MessageChannel.EMAIL, MessageChannel.WHATSAPP],
        }),
      },
      messagingChannelSetting: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaService;
    const execute = vi.fn().mockResolvedValue({ id: 'message-1' });
    const createMessage = { execute } as unknown as CreateMessageService;
    const service = new DispatchConfiguredNotificationService(
      prisma,
      createMessage,
    );

    await service.execute('order.created', event);

    expect(execute).toHaveBeenCalledTimes(2);
    expect(execute).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        channel: MessageChannel.EMAIL,
        type: MessageType.TRANSACTIONAL,
        templateKey: 'email.orders.order-confirmation',
        idempotencyKey: 'order-created:order-1',
      }),
    );
    expect(execute).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        channel: MessageChannel.WHATSAPP,
        type: MessageType.TRANSACTIONAL,
        templateKey: 'whatsapp.orders.order-confirmation',
        idempotencyKey: 'order-created:order-1:WHATSAPP',
      }),
    );
  });

  it('preserves email-only delivery when no event-specific setting exists', async () => {
    const prisma = {
      messagingEventSetting: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      messagingChannelSetting: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaService;
    const execute = vi.fn().mockResolvedValue({ id: 'message-1' });
    const createMessage = { execute } as unknown as CreateMessageService;
    const service = new DispatchConfiguredNotificationService(
      prisma,
      createMessage,
    );

    await service.execute('order.created', event);

    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: MessageChannel.EMAIL,
        templateKey: 'email.orders.order-confirmation',
        idempotencyKey: 'order-created:order-1',
      }),
    );
  });

  it('does not dispatch a globally disabled channel', async () => {
    const prisma = {
      messagingEventSetting: {
        findUnique: vi.fn().mockResolvedValue({
          channels: [MessageChannel.EMAIL, MessageChannel.WHATSAPP],
        }),
      },
      messagingChannelSetting: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { channel: MessageChannel.EMAIL, enabled: false },
          ]),
      },
    } as unknown as PrismaService;
    const execute = vi.fn().mockResolvedValue({ id: 'message-1' });
    const createMessage = { execute } as unknown as CreateMessageService;
    const service = new DispatchConfiguredNotificationService(
      prisma,
      createMessage,
    );

    await service.execute('order.created', event);

    expect(prisma.messagingChannelSetting.findMany).toHaveBeenCalledWith({
      where: {
        channel: { in: [MessageChannel.EMAIL, MessageChannel.WHATSAPP] },
      },
      select: { channel: true, enabled: true },
    });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: MessageChannel.WHATSAPP,
        templateKey: 'whatsapp.orders.order-confirmation',
      }),
    );
  });

  it('does not block another channel when one delivery attempt fails', async () => {
    const prisma = {
      messagingEventSetting: {
        findUnique: vi.fn().mockResolvedValue({
          channels: [MessageChannel.EMAIL, MessageChannel.WHATSAPP],
        }),
      },
      messagingChannelSetting: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaService;
    const execute = vi
      .fn()
      .mockRejectedValueOnce(new Error('SMTP unavailable'))
      .mockResolvedValueOnce({ id: 'message-2' });
    const createMessage = { execute } as unknown as CreateMessageService;
    const service = new DispatchConfiguredNotificationService(
      prisma,
      createMessage,
    );

    await expect(
      service.execute('order.created', event),
    ).resolves.toBeUndefined();
    expect(execute).toHaveBeenCalledTimes(2);
  });
});
