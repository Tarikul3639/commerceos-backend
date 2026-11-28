import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetOrderReturnsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrderReturns() {
    const [total, pending, approved, partiallyPaid, completed, rejected] =
      await Promise.all([
        this.prisma.orderReturn.count(),
        this.prisma.orderReturn.count({ where: { status: 'PENDING' } }),
        this.prisma.orderReturn.count({ where: { status: 'APPROVED' } }),
        this.prisma.orderReturn.count({ where: { status: 'PARTIALLY_PAID' } }),
        this.prisma.orderReturn.count({ where: { status: 'COMPLETED' } }),
        this.prisma.orderReturn.count({ where: { status: 'REJECTED' } }),
      ]);
    return { total, pending, approved, partiallyPaid, completed, rejected };
  }
}
