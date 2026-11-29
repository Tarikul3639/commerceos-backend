import { Injectable } from '@nestjs/common';
import { MessageStatus } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetMessageSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async execute() {
    const [total, accepted, delivered, pending, failed, cancelled, byChannel] =
      await Promise.all([
        this.prisma.message.count(),
        this.prisma.message.count({
          where: {
            status: { in: [MessageStatus.ACCEPTED, MessageStatus.SENT] },
          },
        }),
        this.prisma.message.count({
          where: {
            status: { in: [MessageStatus.DELIVERED, MessageStatus.READ] },
          },
        }),
        this.prisma.message.count({
          where: {
            status: {
              in: [
                MessageStatus.PENDING,
                MessageStatus.QUEUED,
                MessageStatus.PROCESSING,
                MessageStatus.RETRYING,
              ],
            },
          },
        }),
        this.prisma.message.count({ where: { status: MessageStatus.FAILED } }),
        this.prisma.message.count({
          where: { status: MessageStatus.CANCELLED },
        }),
        this.prisma.message.groupBy({
          by: ['channel'],
          _count: { _all: true },
        }),
      ]);
    return {
      total,
      accepted,
      delivered,
      pending,
      failed,
      cancelled,
      byChannel: Object.fromEntries(
        byChannel.map((item) => [item.channel, item._count._all]),
      ),
    };
  }
}
