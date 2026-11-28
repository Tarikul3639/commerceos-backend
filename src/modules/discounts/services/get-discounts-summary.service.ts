import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetDiscountsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getDiscounts() {
    const now = new Date();
    const [total, active, inactive, scheduled, expired, limitedDiscounts] =
      await Promise.all([
        this.prisma.discount.count(),
        this.prisma.discount.count({
          where: {
            isActive: true,
            AND: [
              { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
              { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
            ],
          },
        }),
        this.prisma.discount.count({ where: { isActive: false } }),
        this.prisma.discount.count({
          where: { isActive: true, startsAt: { gt: now } },
        }),
        this.prisma.discount.count({ where: { endsAt: { lt: now } } }),
        this.prisma.discount.findMany({
          where: { usageLimit: { not: null } },
          select: { usageLimit: true, usedCount: true },
        }),
      ]);
    const exhausted = limitedDiscounts.filter(
      (discount) =>
        discount.usageLimit !== null &&
        discount.usedCount >= discount.usageLimit,
    ).length;
    return { total, active, inactive, scheduled, expired, exhausted };
  }
}
