import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetCategoriesSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getCategories() {
    const [total, active, inactive, deleted] = await Promise.all([
      this.prisma.category.count(),
      this.prisma.category.count({
        where: { deletedAt: null, isActive: true },
      }),
      this.prisma.category.count({
        where: { deletedAt: null, isActive: false },
      }),
      this.prisma.category.count({ where: { deletedAt: { not: null } } }),
    ]);
    return { total, active, inactive, deleted };
  }
}
