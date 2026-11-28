import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetPaymentsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getPayments() {
    const [
      total,
      payments,
      refunds,
      pending,
      paid,
      failed,
      refunded,
      cancelled,
      paidAmount,
      refundedAmount,
    ] = await Promise.all([
      this.prisma.payment.count(),
      this.prisma.payment.count({ where: { type: 'PAYMENT' } }),
      this.prisma.payment.count({ where: { type: 'REFUND' } }),
      this.prisma.payment.count({ where: { status: 'PENDING' } }),
      this.prisma.payment.count({ where: { status: 'PAID', type: 'PAYMENT' } }),
      this.prisma.payment.count({ where: { status: 'FAILED' } }),
      this.prisma.payment.count({ where: { status: 'REFUNDED' } }),
      this.prisma.payment.count({ where: { status: 'CANCELLED' } }),
      this.prisma.payment.aggregate({
        where: { status: 'PAID', type: 'PAYMENT' },
        _sum: { amount: true },
      }),
      this.prisma.payment.aggregate({
        where: { type: 'REFUND' },
        _sum: { amount: true },
      }),
    ]);
    return {
      total,
      payments,
      refunds,
      pending,
      paid,
      failed,
      refunded,
      cancelled,
      totalPaidAmount: paidAmount._sum.amount?.toString() ?? '0',
      totalRefundAmount: refundedAmount._sum.amount?.toString() ?? '0',
    };
  }
}
