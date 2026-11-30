import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageChannel as PrismaMessageChannel } from '../../../../infrastructure/database/generated/prisma/enums.js';
import {
  NOTIFICATION_EVENT_CONFIG,
  type NotificationEventKey,
} from '../../events/notification-event.config.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import { getRegisteredTemplate } from '../../templates/registry/template.registry.js';
import { getMetaWhatsAppConfiguration } from '../../../../infrastructure/messaging/providers/whatsapp/meta/meta-whatsapp.config.js';
import { MessageChannelDisabledError } from '../../core/errors/messaging.errors.js';

type ChannelReadiness = {
  ready: boolean;
  reason?: string;
};

@Injectable()
export class NotificationEventSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private isTemplateAvailable(templateKey: string): boolean {
    const template = getRegisteredTemplate(templateKey);
    return Boolean(template && template.status === TemplateStatus.ACTIVE);
  }

  private isWhatsAppProviderReady(templateKey: string): ChannelReadiness {
    try {
      const config = getMetaWhatsAppConfiguration(this.configService);
      if (
        !config.accessToken ||
        !config.phoneNumberId ||
        !config.graphApiVersion
      ) {
        return {
          ready: false,
          reason:
            'Configure Meta WhatsApp access token, phone number ID and Graph API version.',
        };
      }

      if (!config.templates[templateKey]) {
        return {
          ready: false,
          reason:
            'Add this event template to META_WHATSAPP_TEMPLATE_MAP using its approved Meta template name.',
        };
      }

      return { ready: true };
    } catch {
      return {
        ready: false,
        reason: 'META_WHATSAPP_TEMPLATE_MAP is invalid. Check its JSON format.',
      };
    }
  }

  private getChannelReadiness(
    channel: string,
    templateKey: string,
  ): ChannelReadiness {
    if (!this.isTemplateAvailable(templateKey)) {
      return {
        ready: false,
        reason: 'No active template is registered for this channel.',
      };
    }

    if (channel === MessageChannel.WHATSAPP.toString()) {
      return this.isWhatsAppProviderReady(templateKey);
    }

    return { ready: true };
  }

  /** Fails synchronously when an admin has disabled a channel for an event. */
  async assertChannelEnabled(
    eventKey: NotificationEventKey,
    channel: MessageChannel,
    message: string,
  ): Promise<void> {
    const saved = await this.prisma.messagingEventSetting.findUnique({
      where: { eventKey },
      select: { channels: true },
    });
    const enabledChannels = saved?.channels ?? [PrismaMessageChannel.EMAIL];
    const channelValue = String(channel);
    if (
      !enabledChannels.some(
        (enabledChannel) => String(enabledChannel) === channelValue,
      )
    ) {
      throw new MessageChannelDisabledError(channel, message);
    }
  }

  /** Returns registered event channels even before external provider setup is complete. */
  async get() {
    const rows = await this.prisma.messagingEventSetting.findMany();
    const saved = new Map<string, PrismaMessageChannel[]>(
      rows.map((row) => [row.eventKey, row.channels]),
    );

    return NOTIFICATION_EVENT_CONFIG.map((event) => {
      const registeredChannels = Object.entries(event.templates)
        .filter(([, templateKey]) => this.isTemplateAvailable(templateKey))
        .map(([channel]) => channel as MessageChannel);

      const channelReadiness = Object.fromEntries(
        Object.entries(event.templates)
          .filter(([channel]) =>
            registeredChannels.includes(channel as MessageChannel),
          )
          .map(([channel, templateKey]) => [
            channel,
            this.getChannelReadiness(channel, templateKey),
          ]),
      ) as Partial<Record<MessageChannel, ChannelReadiness>>;

      const configuredChannels = saved.get(event.eventKey);
      const enabledChannels = configuredChannels
        ? configuredChannels.filter((channel) =>
            registeredChannels.includes(channel as MessageChannel),
          )
        : [PrismaMessageChannel.EMAIL].filter((channel) =>
            registeredChannels.includes(channel as MessageChannel),
          );

      return {
        eventKey: event.eventKey,
        label: event.label,
        description: event.description,
        availableChannels: registeredChannels,
        enabledChannels,
        channelReadiness,
      };
    });
  }

  /** Validates provider readiness before persisting an event channel selection. */
  async update(eventKey: NotificationEventKey, channels: MessageChannel[]) {
    const event = NOTIFICATION_EVENT_CONFIG.find(
      (item) => item.eventKey === eventKey,
    );
    if (!event) throw new NotFoundException('Notification event not found.');

    const registeredChannels = Object.entries(event.templates)
      .filter(([, templateKey]) => this.isTemplateAvailable(templateKey))
      .map(([channel]) => channel as MessageChannel);

    const unsupported = channels.filter(
      (channel) => !registeredChannels.includes(channel),
    );
    if (unsupported.length) {
      throw new BadRequestException(
        'One or more selected channels do not have an active registered template.',
      );
    }

    if (channels.includes(MessageChannel.WHATSAPP)) {
      const whatsappTemplateKey = Object.entries(event.templates).find(
        ([channel]) => channel === MessageChannel.WHATSAPP.toString(),
      )?.[1];

      const readiness = whatsappTemplateKey
        ? this.isWhatsAppProviderReady(whatsappTemplateKey)
        : {
            ready: false,
            reason: 'WhatsApp template is not configured for this event.',
          };

      if (!readiness.ready) {
        throw new BadRequestException(
          readiness.reason ?? 'Meta WhatsApp is not configured for this event.',
        );
      }
    }

    const databaseChannels = channels as unknown as PrismaMessageChannel[];
    await this.prisma.messagingEventSetting.upsert({
      where: { eventKey },
      create: { eventKey, channels: databaseChannels },
      update: { channels: databaseChannels },
    });

    return (await this.get()).find((item) => item.eventKey === eventKey);
  }
}
