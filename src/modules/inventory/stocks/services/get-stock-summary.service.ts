import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetStockSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getStock() {
    const [
      products,
      variants,
      productStock,
      variantStock,
      productOut,
      variantOut,
      productLow,
      variantLow,
    ] = await Promise.all([
      this.prisma.product.count({
        where: { deletedAt: null, variants: { none: { deletedAt: null } } },
      }),
      this.prisma.productVariant.count({
        where: {
          deletedAt: null,
          isActive: true,
          product: { deletedAt: null },
        },
      }),
      this.prisma.product.aggregate({
        where: { deletedAt: null, variants: { none: { deletedAt: null } } },
        _sum: { stock: true },
      }),
      this.prisma.productVariant.aggregate({
        where: {
          deletedAt: null,
          isActive: true,
          product: { deletedAt: null },
        },
        _sum: { stock: true },
      }),
      this.prisma.product.count({
        where: {
          deletedAt: null,
          variants: { none: { deletedAt: null } },
          stock: { lte: 0 },
        },
      }),
      this.prisma.productVariant.count({
        where: {
          deletedAt: null,
          isActive: true,
          product: { deletedAt: null },
          stock: { lte: 0 },
        },
      }),
      this.prisma.product.count({
        where: {
          deletedAt: null,
          variants: { none: { deletedAt: null } },
          stock: { gt: 0, lte: 5 },
        },
      }),
      this.prisma.productVariant.count({
        where: {
          deletedAt: null,
          isActive: true,
          product: { deletedAt: null },
          stock: { gt: 0, lte: 5 },
        },
      }),
    ]);
    return {
      productRecords: products,
      variantRecords: variants,
      totalRecords: products + variants,
      totalStockUnits:
        (productStock._sum.stock ?? 0) + (variantStock._sum.stock ?? 0),
      outOfStock: productOut + variantOut,
      lowStock: productLow + variantLow,
    };
  }
}
