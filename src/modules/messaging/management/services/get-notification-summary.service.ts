import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetNotificationSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string) {
    const [total, unread, read] = await Promise.all([
      this.prisma.notification.count({ where: { userId } }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
      this.prisma.notification.count({ where: { userId, isRead: true } }),
    ]);
    return { total, unread, read };
  }
}
