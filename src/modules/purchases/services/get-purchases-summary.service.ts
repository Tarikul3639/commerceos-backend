import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetPurchasesSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getPurchases() {
    const [total, pending, received, cancelled, value] = await Promise.all([
      this.prisma.purchase.count(),
      this.prisma.purchase.count({ where: { status: 'PENDING' } }),
      this.prisma.purchase.count({ where: { status: 'RECEIVED' } }),
      this.prisma.purchase.count({ where: { status: 'CANCELLED' } }),
      this.prisma.purchase.aggregate({ _sum: { total: true } }),
    ]);
    return {
      total,
      pending,
      received,
      cancelled,
      totalPurchaseValue: value._sum.total?.toString() ?? '0',
    };
  }
}
