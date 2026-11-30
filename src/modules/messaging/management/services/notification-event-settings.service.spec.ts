import { describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { NotificationEventSettingsService } from './notification-event-settings.service.js';

describe('NotificationEventSettingsService WhatsApp readiness', () => {
  const createPrisma = () =>
    ({
      messagingEventSetting: {
        findMany: vi.fn().mockResolvedValue([]),
        upsert: vi.fn().mockResolvedValue({ eventKey: 'order.created' }),
      },
    }) as unknown as PrismaService;

  const createConfig = (configured: boolean) => {
    const templateMap = configured
      ? JSON.stringify({
          'whatsapp.orders.order-confirmation': {
            name: 'approved_order_confirmation',
            language: 'en_US',
            bodyParameters: ['customerName', 'orderNumber', 'total', 'appName'],
          },
          'whatsapp.inventory.low-stock': {
            name: 'approved_low_stock_alert',
            language: 'en_US',
            bodyParameters: [
              'productName',
              'sku',
              'availableQuantity',
              'threshold',
              'productUrl',
            ],
          },
        })
      : '';
    return {
      get: vi.fn((key: string) => {
        const values: Record<string, string> = {
          META_WHATSAPP_ACCESS_TOKEN: configured ? 'token' : '',
          META_WHATSAPP_PHONE_NUMBER_ID: configured ? 'phone-id' : '',
          META_WHATSAPP_GRAPH_API_VERSION: configured ? 'vXX.X' : '',
          META_WHATSAPP_TEMPLATE_MAP: templateMap,
        };
        return values[key];
      }),
    } as unknown as ConfigService;
  };

  it('shows registered WhatsApp routes while marking provider setup as incomplete', async () => {
    const service = new NotificationEventSettingsService(
      createPrisma(),
      createConfig(false),
    );

    const events = await service.get();
    const orderCreated = events.find(
      (event) => event.eventKey === 'order.created',
    );

    expect(orderCreated?.availableChannels).toContain(MessageChannel.EMAIL);
    expect(orderCreated?.availableChannels).toContain(MessageChannel.WHATSAPP);
    expect(orderCreated?.channelReadiness?.WHATSAPP?.ready).toBe(false);
    expect(orderCreated?.channelReadiness?.WHATSAPP?.reason).toContain(
      'Configure Meta WhatsApp',
    );
  });

  it('exposes WhatsApp when credentials and the exact event template mapping exist', async () => {
    const service = new NotificationEventSettingsService(
      createPrisma(),
      createConfig(true),
    );

    const events = await service.get();
    const orderCreated = events.find(
      (event) => event.eventKey === 'order.created',
    );

    expect(orderCreated?.availableChannels).toContain(MessageChannel.WHATSAPP);
    expect(orderCreated?.channelReadiness?.WHATSAPP?.ready).toBe(true);
  });

  it('exposes low-stock WhatsApp routing and reports missing provider mapping', async () => {
    const service = new NotificationEventSettingsService(
      createPrisma(),
      createConfig(false),
    );

    const events = await service.get();
    const lowStock = events.find(
      (event) => event.eventKey === 'inventory.low-stock',
    );

    expect(lowStock?.availableChannels).toContain(MessageChannel.EMAIL);
    expect(lowStock?.availableChannels).toContain(MessageChannel.WHATSAPP);
    expect(lowStock?.channelReadiness?.WHATSAPP?.ready).toBe(false);
    expect(lowStock?.channelReadiness?.WHATSAPP?.reason).toContain(
      'Configure Meta WhatsApp',
    );
  });

  it('marks low-stock WhatsApp ready when credentials and its approved template mapping exist', async () => {
    const service = new NotificationEventSettingsService(
      createPrisma(),
      createConfig(true),
    );

    const events = await service.get();
    const lowStock = events.find(
      (event) => event.eventKey === 'inventory.low-stock',
    );

    expect(lowStock?.availableChannels).toContain(MessageChannel.WHATSAPP);
    expect(lowStock?.channelReadiness?.WHATSAPP?.ready).toBe(true);
  });

  it('rejects enabling WhatsApp when its provider mapping is not configured', async () => {
    const service = new NotificationEventSettingsService(
      createPrisma(),
      createConfig(false),
    );

    await expect(
      service.update('order.created', [MessageChannel.WHATSAPP]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
