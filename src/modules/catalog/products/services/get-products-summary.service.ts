import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetProductsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getProducts() {
    const where = { deletedAt: null };
    const [
      total,
      draft,
      proposed,
      published,
      rejected,
      featured,
      outOfStock,
      lowStock,
      stock,
    ] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.count({ where: { ...where, status: 'DRAFT' } }),
      this.prisma.product.count({ where: { ...where, status: 'PROPOSED' } }),
      this.prisma.product.count({ where: { ...where, status: 'PUBLISHED' } }),
      this.prisma.product.count({ where: { ...where, status: 'REJECTED' } }),
      this.prisma.product.count({ where: { ...where, isFeatured: true } }),
      this.prisma.product.count({ where: { ...where, stock: { lte: 0 } } }),
      this.prisma.product.count({
        where: { ...where, stock: { gt: 0, lte: 5 } },
      }),
      this.prisma.product.aggregate({ where, _sum: { stock: true } }),
    ]);
    return {
      total,
      draft,
      proposed,
      published,
      rejected,
      featured,
      outOfStock,
      lowStock,
      totalStockUnits: stock._sum.stock ?? 0,
    };
  }
}
