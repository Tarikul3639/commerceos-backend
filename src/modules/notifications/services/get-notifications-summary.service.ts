import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetNotificationsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getNotifications() {
    const [total, unread, read, info, success, warning, error] =
      await Promise.all([
        this.prisma.notification.count(),
        this.prisma.notification.count({ where: { isRead: false } }),
        this.prisma.notification.count({ where: { isRead: true } }),
        this.prisma.notification.count({ where: { type: 'INFO' } }),
        this.prisma.notification.count({ where: { type: 'SUCCESS' } }),
        this.prisma.notification.count({ where: { type: 'WARNING' } }),
        this.prisma.notification.count({ where: { type: 'ERROR' } }),
      ]);
    return { total, unread, read, info, success, warning, error };
  }
}
