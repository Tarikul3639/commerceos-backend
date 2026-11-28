import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetSuppliersSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getSuppliers() {
    const [total, active, inactive, deleted] = await Promise.all([
      this.prisma.supplier.count(),
      this.prisma.supplier.count({
        where: { deletedAt: null, isActive: true },
      }),
      this.prisma.supplier.count({
        where: { deletedAt: null, isActive: false },
      }),
      this.prisma.supplier.count({ where: { deletedAt: { not: null } } }),
    ]);
    return { total, active, inactive, deleted };
  }
}
