import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetEmailsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getEmails() {
    const [total, sent, pending, failed] = await Promise.all([
      this.prisma.emailLog.count(),
      this.prisma.emailLog.count({ where: { status: 'SENT' } }),
      this.prisma.emailLog.count({ where: { status: 'PENDING' } }),
      this.prisma.emailLog.count({ where: { status: 'FAILED' } }),
    ]);
    return { total, sent, pending, failed };
  }
}
