import { Injectable } from '@nestjs/common';
import {
  MessageChannel,
  MessageStatus,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetEmailsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getEmails() {
    const email = { channel: MessageChannel.EMAIL };
    const [total, sent, pending, failed] = await Promise.all([
      this.prisma.message.count({ where: email }),
      this.prisma.message.count({
        where: {
          ...email,
          status: {
            in: [
              MessageStatus.ACCEPTED,
              MessageStatus.SENT,
              MessageStatus.DELIVERED,
              MessageStatus.READ,
            ],
          },
        },
      }),
      this.prisma.message.count({
        where: {
          ...email,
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
      this.prisma.message.count({
        where: { ...email, status: MessageStatus.FAILED },
      }),
    ]);
    return { total, sent, pending, failed };
  }
}
