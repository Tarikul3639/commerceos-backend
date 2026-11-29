import { BadRequestException, Injectable } from '@nestjs/common';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import type { UpdateMessageSettingsDto } from '../dto/update-message-settings.dto.js';

const CHANNELS = [
  ['system', MessageChannel.SYSTEM],
  ['email', MessageChannel.EMAIL],
  ['whatsapp', MessageChannel.WHATSAPP],
  ['sms', MessageChannel.SMS],
  ['telegram', MessageChannel.TELEGRAM],
] as const;

@Injectable()
export class UpdateMessageSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get() {
    const rows = await this.prisma.messagingChannelSetting.findMany();
    const settings = new Map(rows.map((row) => [row.channel, row.enabled]));
    return Object.fromEntries(
      CHANNELS.map(([key, channel]) => [key, settings.get(channel) ?? true]),
    );
  }

  async update(input: UpdateMessageSettingsDto) {
    const updates = CHANNELS.filter(([key]) => input[key] !== undefined);
    if (!updates.length) {
      throw new BadRequestException(
        'At least one channel setting is required.',
      );
    }

    await this.prisma.$transaction(
      updates.map(([key, channel]) =>
        this.prisma.messagingChannelSetting.upsert({
          where: { channel },
          create: { channel, enabled: input[key]! },
          update: { enabled: input[key]! },
        }),
      ),
    );

    return this.get();
  }
}
