import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetBrandsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getBrands() {
    const [total, active, inactive, deleted] = await Promise.all([
      this.prisma.brand.count(),
      this.prisma.brand.count({ where: { deletedAt: null, isActive: true } }),
      this.prisma.brand.count({ where: { deletedAt: null, isActive: false } }),
      this.prisma.brand.count({ where: { deletedAt: { not: null } } }),
    ]);
    return { total, active, inactive, deleted };
  }
}
