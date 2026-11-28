import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetActivityLogsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getActivityLogs() {
    const [total, create, update, deleteCount, login] = await Promise.all([
      this.prisma.activityLog.count(),
      this.prisma.activityLog.count({ where: { type: 'CREATE' } }),
      this.prisma.activityLog.count({ where: { type: 'UPDATE' } }),
      this.prisma.activityLog.count({ where: { type: 'DELETE' } }),
      this.prisma.activityLog.count({ where: { type: 'LOGIN' } }),
    ]);
    return { total, create, update, delete: deleteCount, login };
  }
}
