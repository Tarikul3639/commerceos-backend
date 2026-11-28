import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetBannersSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getBanners() {
    const now = new Date();
    const [total, active, inactive, scheduled, expired] = await Promise.all([
      this.prisma.banner.count(),
      this.prisma.banner.count({
        where: {
          isActive: true,
          AND: [
            { OR: [{ startAt: null }, { startAt: { lte: now } }] },
            { OR: [{ endAt: null }, { endAt: { gte: now } }] },
          ],
        },
      }),
      this.prisma.banner.count({ where: { isActive: false } }),
      this.prisma.banner.count({
        where: { isActive: true, startAt: { gt: now } },
      }),
      this.prisma.banner.count({ where: { endAt: { lt: now } } }),
    ]);
    return { total, active, inactive, scheduled, expired };
  }
}
