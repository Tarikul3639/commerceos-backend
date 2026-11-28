import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetPurchaseReturnsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getPurchaseReturns() {
    const [total, pending, approved, completed, rejected] = await Promise.all([
      this.prisma.purchaseReturn.count(),
      this.prisma.purchaseReturn.count({ where: { status: 'PENDING' } }),
      this.prisma.purchaseReturn.count({ where: { status: 'APPROVED' } }),
      this.prisma.purchaseReturn.count({ where: { status: 'COMPLETED' } }),
      this.prisma.purchaseReturn.count({ where: { status: 'REJECTED' } }),
    ]);
    return { total, pending, approved, completed, rejected };
  }
}
