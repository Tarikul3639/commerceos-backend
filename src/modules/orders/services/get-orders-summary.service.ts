import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetOrdersSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getOrders() {
    const [total, pending, confirmed, processing, shipped, delivered, cancelled, value] =
      await Promise.all([
        this.prisma.order.count(),
        this.prisma.order.count({ where: { status: 'PENDING' } }),
        this.prisma.order.count({ where: { status: 'CONFIRMED' } }),
        this.prisma.order.count({ where: { status: 'PROCESSING' } }),
        this.prisma.order.count({ where: { status: 'SHIPPED' } }),
        this.prisma.order.count({ where: { status: 'DELIVERED' } }),
        this.prisma.order.count({ where: { status: 'CANCELLED' } }),
        this.prisma.order.aggregate({ _sum: { total: true } }),
      ]);
    return { total, pending, confirmed, processing, shipped, delivered, cancelled, totalOrderValue: value._sum.total?.toString() ?? '0' };
  }
}
