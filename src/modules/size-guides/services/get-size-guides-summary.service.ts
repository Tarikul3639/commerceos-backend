import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetSizeGuidesSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getSizeGuides() {
    const [total, used] = await Promise.all([
      this.prisma.sizeGuide.count(),
      this.prisma.sizeGuide.count({ where: { products: { some: {} } } }),
    ]);
    return { total, used, unused: total - used };
  }
}
